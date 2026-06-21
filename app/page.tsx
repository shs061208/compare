'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/components/AuthContext'
import { createClient } from '@/lib/supabase/client'

type Tab = 'home' | 'compare' | 'bottleneck' | 'storage'

export default function Home() {
  const { user, signInWithGoogle, signOut } = useAuth()
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const supabaseClient = createClient()

  // --- B: 1:1 Spec Comparison State ---
  const [compareType, setCompareType] = useState<'cpu' | 'gpu'>('cpu')
  const [searchQuery1, setSearchQuery1] = useState('')
  const [searchQuery2, setSearchQuery2] = useState('')
  const [options1, setOptions1] = useState<any[]>([])
  const [options2, setOptions2] = useState<any[]>([])
  const [selectedDevice1, setSelectedDevice1] = useState<any | null>(null)
  const [selectedDevice2, setSelectedDevice2] = useState<any | null>(null)
  const [loading1, setLoading1] = useState(false)
  const [loading2, setLoading2] = useState(false)
  const [isOpen1, setIsOpen1] = useState(false)
  const [isOpen2, setIsOpen2] = useState(false)

  // --- C: Bottleneck Simulator State ---
  const [simCpuQuery, setSimCpuQuery] = useState('')
  const [simGpuQuery, setSimGpuQuery] = useState('')
  const [simCpuOptions, setSimCpuOptions] = useState<any[]>([])
  const [simGpuOptions, setSimGpuOptions] = useState<any[]>([])
  const [selectedSimCpu, setSelectedSimCpu] = useState<any | null>(null)
  const [selectedSimGpu, setSelectedSimGpu] = useState<any | null>(null)
  const [isOpenSimCpu, setIsOpenSimCpu] = useState(false)
  const [isOpenSimGpu, setIsOpenSimGpu] = useState(false)
  const [loadingSimCpu, setLoadingSimCpu] = useState(false)
  const [loadingSimGpu, setLoadingSimGpu] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)

  // --- D: Saved Builds State ---
  const [savedBuilds, setSavedBuilds] = useState<any[]>([])
  const [loadingSavedBuilds, setLoadingSavedBuilds] = useState(false)
  const [editingBuildId, setEditingBuildId] = useState<string | null>(null)
  const [editCpuQuery, setEditCpuQuery] = useState('')
  const [editGpuQuery, setEditGpuQuery] = useState('')
  const [editCpuOptions, setEditCpuOptions] = useState<any[]>([])
  const [editGpuOptions, setEditGpuOptions] = useState<any[]>([])
  const [selectedEditCpu, setSelectedEditCpu] = useState<any | null>(null)
  const [selectedEditGpu, setSelectedEditGpu] = useState<any | null>(null)
  const [isOpenEditCpu, setIsOpenEditCpu] = useState(false)
  const [isOpenEditGpu, setIsOpenEditGpu] = useState(false)
  const [loadingEditCpu, setLoadingEditCpu] = useState(false)
  const [loadingEditGpu, setLoadingEditGpu] = useState(false)

  const tabs = [
    { id: 'home', label: '실험실 홈' },
    { id: 'compare', label: '1:1 스펙 비교' },
    { id: 'bottleneck', label: '병목 계산기' },
    { id: 'storage', label: '내 저장소' }
  ] as const

  const fetchOptions = async (
    type: 'cpu' | 'gpu',
    query: string,
    setOptions: (opts: any[]) => void,
    setLoading: (l: boolean) => void
  ) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/hardware?type=${type}&q=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (Array.isArray(data)) {
        setOptions(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Fetch initial list and reset selections when compareType changes
  useEffect(() => {
    setSelectedDevice1(null)
    setSelectedDevice2(null)
    setSearchQuery1('')
    setSearchQuery2('')
    fetchOptions(compareType, '', setOptions1, setLoading1)
    fetchOptions(compareType, '', setOptions2, setLoading2)
  }, [compareType])

  // Fetch initial simulator options
  useEffect(() => {
    fetchOptions('cpu', '', setSimCpuOptions, setLoadingSimCpu)
    fetchOptions('gpu', '', setSimGpuOptions, setLoadingSimGpu)
  }, [])

  // Helper to extract year from release date string
  const parseLaunchYear = (releasedStr: string): number => {
    if (!releasedStr) return 2000
    const match = releasedStr.match(/^(\d{4})/)
    if (match) {
      return parseInt(match[1], 10)
    }
    return 2000
  }

  // CPU Gaming Score Formula
  const calculateCpuGamingScore = (cpu: any): number => {
    const launchYear = parseLaunchYear(cpu.released)
    const activeCores = Math.min(cpu.cores || 1, 8)
    const baseScore = activeCores * ((cpu.base_clock || 2000) / 1000)
    const yearWeight = (launchYear - 1999) * 1.5
    let score = baseScore * yearWeight
    
    // X3D Special Bonus
    const isX3D = cpu.name && (cpu.name.toUpperCase().includes('X3D'))
    const hasMonsterCache = cpu.l3_cache >= 90000 || cpu.l3_cache >= 90
    if (isX3D || hasMonsterCache) {
      score *= 1.5
    }
    
    // Workstation Penalty
    const isThreadripper = cpu.name && cpu.name.toUpperCase().includes('THREADRIPPER')
    if (isThreadripper) {
      score *= 0.7
    }
    
    return score
  }

  // GPU Gaming Score Formula
  const calculateGpuGamingScore = (gpu: any): number => {
    const launchYear = parseLaunchYear(gpu.released)
    const effectiveClock = gpu.boost_clock || gpu.base_clock || 1000
    const baseScore = ((gpu.mem_size_mb || 1024) / 1024) * (effectiveClock / 1000)
    const yearWeight = (launchYear - 1999) * 2.0
    return baseScore * yearWeight
  }

  // Calculate bottleneck rate and balance using new gaming power formulas
  const calculateBottleneckForBuild = (cpu: any, gpu: any) => {
    if (!cpu || !gpu) return null

    const cpuYear = parseLaunchYear(cpu.released)
    const gpuYear = parseLaunchYear(gpu.released)
    const yearDiff = Math.abs(cpuYear - gpuYear)

    // 1. Absolute Launch Year Gap Check (6+ years difference)
    if (yearDiff >= 6) {
      if (cpuYear > gpuYear) {
        return {
          rate: 95,
          isCpuBottleneck: false,
          isExtreme: true,
          label: "GPU 성능 극심한 부족 (병목률 95%+)",
          advice: "글카가 너무 오래되어 최신 CPU 성능을 전혀 쓰지 못합니다.",
          cpuScore: Math.round(calculateCpuGamingScore(cpu) * 10) / 10,
          gpuScore: Math.round(calculateGpuGamingScore(gpu) * 10) / 10,
          isBalanced: false
        }
      } else {
        return {
          rate: 95,
          isCpuBottleneck: true,
          isExtreme: true,
          label: "CPU 성능 극심한 부족 (병목률 95%+)",
          advice: "구형 CPU의 한계로 최신 그래픽카드가 제 성능의 반도 내지 못합니다.",
          cpuScore: Math.round(calculateCpuGamingScore(cpu) * 10) / 10,
          gpuScore: Math.round(calculateGpuGamingScore(gpu) * 10) / 10,
          isBalanced: false
        }
      }
    }

    // 2. Relative Score Gap Check (within 6 years)
    const cpuScore = calculateCpuGamingScore(cpu)
    const gpuScore = calculateGpuGamingScore(gpu)
    
    if (cpuScore === 0 && gpuScore === 0) {
      return {
        rate: 0,
        isCpuBottleneck: false,
        isExtreme: false,
        label: "판정 불가",
        advice: "스펙 데이터 부족으로 분석할 수 없습니다.",
        cpuScore: 0,
        gpuScore: 0,
        isBalanced: true
      }
    }

    const rate = Math.min(Math.round((Math.abs(cpuScore - gpuScore) / Math.max(cpuScore, gpuScore)) * 100), 100)
    const isCpuBottleneck = gpuScore > cpuScore
    const isBalanced = rate <= 20

    return {
      rate,
      isCpuBottleneck,
      isExtreme: false,
      label: isBalanced 
        ? "게이밍 최적 밸런스 조합" 
        : (isCpuBottleneck ? "CPU 성능 부족 (병목 현상 감지)" : "GPU 성능 부족 (병목 현상 감지)"),
      advice: isBalanced
        ? "CPU와 GPU 간 체급 밸런스가 매우 뛰어나며 자원을 손실 없이 유기적으로 교환할 수 있는 최적의 매칭 상태입니다."
        : (isCpuBottleneck
          ? "GPU 연산 처리에 비해 CPU 성능이 부족하여 CPU 연산 병목이 유발됩니다. 프로세서 한 체급 향상을 권장합니다."
          : "CPU 연산에 비해 GPU 성능이 부족하여 GPU 대기 병목이 유발됩니다. 더 나은 GPU로 변경하거나 게임의 해상도를 높이십시오."),
      cpuScore: Math.round(cpuScore * 10) / 10,
      gpuScore: Math.round(gpuScore * 10) / 10,
      isBalanced
    }
  }

  const bottleneckInfo = calculateBottleneckForBuild(selectedSimCpu, selectedSimGpu)

  // --- E: Saved Builds DB & State Handlers ---
  const fetchSavedBuilds = async () => {
    if (!user) return
    setLoadingSavedBuilds(true)
    try {
      const res = await fetch('/api/saved-builds')
      const data = await res.json()
      if (res.ok && Array.isArray(data)) {
        const normalizedData = data.map((build: any) => {
          let cpuObj = build.cpu
          let gpuObj = build.gpu
          if (Array.isArray(cpuObj)) cpuObj = cpuObj[0]
          if (Array.isArray(gpuObj)) gpuObj = gpuObj[0]
          return {
            ...build,
            cpu: cpuObj || null,
            gpu: gpuObj || null
          }
        })
        setSavedBuilds(normalizedData)
      } else {
        console.error('Error fetching saved builds:', data.error)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingSavedBuilds(false)
    }
  }

  const handleSaveBuild = async () => {
    if (!user) {
      setShowLoginModal(true)
      return
    }

    if (!selectedSimCpu || !selectedSimGpu) {
      alert('CPU와 GPU를 모두 선택해 주세요.')
      return
    }

    try {
      const { error } = await supabaseClient
        .from('saved_builds')
        .insert({
          user_id: user.id,
          cpu_id: selectedSimCpu.id,
          gpu_id: selectedSimGpu.id,
        })

      if (error) throw error
      alert('실험 결과가 성공적으로 저장되었습니다!')
      fetchSavedBuilds()
    } catch (err: any) {
      console.error(err)
      alert(`저장 중 오류가 발생했습니다: ${err.message}`)
    }
  }

  const handleDeleteBuild = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return
    try {
      const { error } = await supabaseClient
        .from('saved_builds')
        .delete()
        .eq('id', id)

      if (error) throw error
      alert('성공적으로 삭제되었습니다.')
      fetchSavedBuilds()
    } catch (err: any) {
      console.error(err)
      alert(`삭제 오류: ${err.message}`)
    }
  }

  const handleUpdateBuild = async (buildId: string) => {
    if (!selectedEditCpu || !selectedEditGpu) {
      alert('CPU와 GPU를 모두 선택해 주세요.')
      return
    }

    try {
      const { error } = await supabaseClient
        .from('saved_builds')
        .update({
          cpu_id: selectedEditCpu.id,
          gpu_id: selectedEditGpu.id,
        })
        .eq('id', buildId)

      if (error) throw error
      alert('성공적으로 변경되었습니다.')
      setEditingBuildId(null)
      fetchSavedBuilds()
    } catch (err: any) {
      console.error(err)
      alert(`변경 오류: ${err.message}`)
    }
  }

  useEffect(() => {
    if (user) {
      fetchSavedBuilds()
    } else {
      setSavedBuilds([])
    }
  }, [user])

  // Helper to format missing values
  const formatValue = (val: any, unit: string = '') => {
    if (val === null || val === undefined || val === '') {
      return '정보 없음'
    }
    if (val === 0 || val === '0') {
      return '지원 안 함'
    }
    return `${val}${unit}`
  }

  // Comparison row component
  const ComparisonRow = ({ label, val1, val2, unit }: { label: string; val1: any; val2: any; unit?: string }) => {
    const formattedVal1 = formatValue(val1, unit)
    const formattedVal2 = formatValue(val2, unit)

    return (
      <div className="grid grid-cols-3 py-3 border-b border-linen-border text-sm">
        <div className="text-stone-gray font-medium">{label}</div>
        <div className="text-ink-black text-center font-normal">{formattedVal1}</div>
        <div className="text-ink-black text-center font-normal">{formattedVal2}</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ivory-canvas flex flex-col font-anthropic-sans select-none">
      {/* GNB (Global Navigation Bar) */}
      <header className="sticky top-0 z-50 bg-ivory-canvas/90 backdrop-blur-sm border-b border-linen-border">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between">
          
           {/* Logo Mark: PCcompare */}
           <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('home')}>
             <span className="font-anthropic-serif text-xl font-normal text-ink-black tracking-tight">
               PCcompare
             </span>
           </div>

          {/* Navigation Links */}
          <nav className="flex items-center gap-6">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-sm font-[430] transition-colors duration-150 relative py-2 ${
                    isActive
                      ? 'text-ink-black'
                      : 'text-stone-gray hover:text-charcoal'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-ink-black rounded-full" />
                  )}
                </button>
              )
            })}
            {user ? (
              <div className="relative group ml-2">
                <button className="flex items-center gap-2 focus:outline-none py-1">
                  <img
                    src={user.user_metadata?.avatar_url || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y'}
                    alt={user.user_metadata?.full_name || 'Profile'}
                    className="w-8 h-8 rounded-full border border-linen-border object-cover"
                  />
                </button>
                {/* Popover / Dropdown on Hover */}
                <div className="absolute right-0 top-full pt-2 w-48 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                  <div className="bg-white border border-linen-border rounded-cards p-3 shadow-sm space-y-2">
                    <div className="px-2 py-1 text-xs text-stone-gray border-b border-linen-border/40 pb-2">
                      <p className="font-semibold text-ink-black truncate">{user.user_metadata?.full_name || '사용자'}</p>
                      <p className="truncate font-light text-[10px] mt-0.5">{user.email}</p>
                    </div>
                    <button
                      onClick={signOut}
                      className="w-full text-left px-2 py-1.5 text-sm text-rose-950 hover:bg-rose-50 rounded-buttons transition-colors duration-150"
                    >
                      로그아웃 (Sign Out)
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowLoginModal(true)}
                className="ml-2 px-5 py-2 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
              >
                로그인
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-12">
        <div className="transition-all duration-300 ease-in-out">
          {activeTab === 'home' && (
            <div className="space-y-16 animate-fade-in max-w-[960px] mx-auto py-8">
              {/* Hero Section */}
              <div className="text-center space-y-6">
                <h1 className="text-5xl md:text-[56px] font-[330] font-anthropic-serif text-ink-black leading-tight tracking-tight">
                  CPU와 GPU 성능의 조화를 연구하다
                </h1>
                 <p className="text-stone-gray text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-light">
                   TechPowerUp 공인 하드웨어 데이터셋 탑재. <br /><br />
                   4700+ CPU/GPU 데이터셋을 기반으로 실시간 게이밍 병목률을 분석하고, 내 시스템에 가장 최적화된 게이밍 조합을 찾아내십시오.
                 </p>
              </div>

              {/* Feature Shortcuts Grid */}
              <div className="grid md:grid-cols-2 gap-8 pt-4">
                {/* Left Card: Spec Comparison */}
                <div className="bg-white border border-linen-border rounded-cards p-8 flex flex-col justify-between h-[320px] transition-colors hover:border-cool-stone">
                  <div className="space-y-4">
                    {/* Decorative Line-art Icon (Simple branch stroke) */}
                    <div className="text-charcoal w-10 h-10 flex items-center justify-center border border-linen-border rounded-md bg-warm-parchment">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M12 2v20M17 5H7a3 3 0 00-3 3v8a3 3 0 003 3h10a3 3 0 003-3V8a3 3 0 00-3-3z" />
                      </svg>
                    </div>
                    <h2 className="text-2xl font-[400] font-anthropic-serif text-ink-black">
                      1:1 스펙 비교
                    </h2>
                    <p className="text-stone-gray text-sm leading-relaxed">
                      두 부품의 상세 스펙 데이터를 비교하여 핵심 성능 요소를 직관적으로 파악합니다.
                    </p>
                  </div>
                  <div>
                    <button
                      onClick={() => setActiveTab('compare')}
                      className="inline-flex items-center justify-center px-5 py-2 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
                    >
                      비교 시작하기
                    </button>
                  </div>
                </div>

                {/* Right Card: Bottleneck Simulator */}
                <div className="bg-white border border-linen-border rounded-cards p-8 flex flex-col justify-between h-[320px] transition-colors hover:border-cool-stone">
                  <div className="space-y-4">
                    {/* Decorative Line-art Icon (Simple scale/network stroke) */}
                    <div className="text-charcoal w-10 h-10 flex items-center justify-center border border-linen-border rounded-md bg-warm-parchment">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M4 12h16M12 4v16M20 8l-4-4M4 16l4 4" />
                      </svg>
                    </div>
                    <h2 className="text-2xl font-[400] font-anthropic-serif text-ink-black">
                      병목 계산기
                    </h2>
                    <p className="text-stone-gray text-sm leading-relaxed">
                      지정된 CPU와 GPU의 게이밍 파워를 측정하여 병목 지수(%)를 시뮬레이션하고 병목 현상의 완화 방안을 처방받으십시오.
                    </p>
                  </div>
                  <div>
                    <button
                      onClick={() => setActiveTab('bottleneck')}
                      className="inline-flex items-center justify-center px-5 py-2 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
                    >
                      시뮬레이션 시작
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'compare' && (
            <div className="space-y-8 animate-fade-in max-w-[960px] mx-auto">
              <div className="space-y-2">
                <h1 className="text-4xl font-[330] font-anthropic-serif text-ink-black leading-tight">
                  1:1 스펙 비교
                </h1>
                <p className="text-stone-gray text-sm">
                  비교하고 싶은 부품을 선택하고 스펙을 비교할 수 있습니다.
                </p>
              </div>

              {/* Segmented Toggle for CPU / GPU */}
              <div className="flex justify-center pt-2">
                <div className="bg-warm-parchment p-1 rounded-nav inline-flex border border-linen-border">
                  <button
                    onClick={() => setCompareType('cpu')}
                    className={`px-6 py-1.5 text-sm font-medium rounded-[7.6px] transition-all duration-150 ${
                      compareType === 'cpu'
                        ? 'bg-white text-ink-black border border-linen-border shadow-sm'
                        : 'text-stone-gray hover:text-charcoal'
                    }`}
                  >
                    CPU 스펙 비교
                  </button>
                  <button
                    onClick={() => setCompareType('gpu')}
                    className={`px-6 py-1.5 text-sm font-medium rounded-[7.6px] transition-all duration-150 ${
                      compareType === 'gpu'
                        ? 'bg-white text-ink-black border border-linen-border shadow-sm'
                        : 'text-stone-gray hover:text-charcoal'
                    }`}
                  >
                    GPU 스펙 비교
                  </button>
                </div>
              </div>

              {/* Selection Panel */}
              <div className="grid md:grid-cols-2 gap-6 pt-4">
                {/* Device 1 Selection Box */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-stone-gray mb-2">비교 대상 1</label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full bg-white border border-linen-border rounded-inputs px-4 py-3 text-sm text-ink-black placeholder-stone-gray focus:border-charcoal focus:outline-none transition-colors"
                      placeholder={`${compareType === 'cpu' ? 'CPU' : 'GPU'} 검색 (제조사 또는 모델명)...`}
                      value={searchQuery1}
                      onChange={(e) => {
                        setSearchQuery1(e.target.value)
                        fetchOptions(compareType, e.target.value, setOptions1, setLoading1)
                        setIsOpen1(true)
                      }}
                      onFocus={() => {
                        setIsOpen1(true)
                        if (options1.length === 0) {
                          fetchOptions(compareType, searchQuery1, setOptions1, setLoading1)
                        }
                      }}
                      onBlur={() => setTimeout(() => setIsOpen1(false), 200)}
                    />
                    {selectedDevice1 && (
                      <button
                        onClick={() => {
                          setSelectedDevice1(null)
                          setSearchQuery1('')
                          fetchOptions(compareType, '', setOptions1, setLoading1)
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-gray hover:text-ink-black text-sm"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {/* Options Dropdown */}
                  {isOpen1 && (options1.length > 0 || loading1) && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-60 overflow-y-auto">
                      {loading1 ? (
                        <div className="px-4 py-3 text-xs text-stone-gray">데이터 검색 중...</div>
                      ) : (
                        options1
                          .filter((opt) => opt.id !== selectedDevice2?.id)
                          .map((opt) => (
                            <div
                              key={opt.id}
                              onClick={() => {
                                setSelectedDevice1(opt)
                                setSearchQuery1(`${opt.manufacturer} ${opt.name}`)
                                setIsOpen1(false)
                              }}
                              className="px-4 py-2.5 text-sm text-charcoal hover:bg-warm-parchment cursor-pointer transition-colors flex justify-between"
                            >
                              <div>
                                <span className="font-semibold text-ink-black">{opt.manufacturer}</span> {opt.name}
                              </div>
                              <span className="text-xs text-stone-gray">({opt.released || '출시일 미정'})</span>
                            </div>
                          ))
                      )}
                    </div>
                  )}
                </div>

                {/* Device 2 Selection Box */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-stone-gray mb-2">비교 대상 2</label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full bg-white border border-linen-border rounded-inputs px-4 py-3 text-sm text-ink-black placeholder-stone-gray focus:border-charcoal focus:outline-none transition-colors"
                      placeholder={`${compareType === 'cpu' ? 'CPU' : 'GPU'} 검색 (제조사 또는 모델명)...`}
                      value={searchQuery2}
                      onChange={(e) => {
                        setSearchQuery2(e.target.value)
                        fetchOptions(compareType, e.target.value, setOptions2, setLoading2)
                        setIsOpen2(true)
                      }}
                      onFocus={() => {
                        setIsOpen2(true)
                        if (options2.length === 0) {
                          fetchOptions(compareType, searchQuery2, setOptions2, setLoading2)
                        }
                      }}
                      onBlur={() => setTimeout(() => setIsOpen2(false), 200)}
                    />
                    {selectedDevice2 && (
                      <button
                        onClick={() => {
                          setSelectedDevice2(null)
                          setSearchQuery2('')
                          fetchOptions(compareType, '', setOptions2, setLoading2)
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-gray hover:text-ink-black text-sm"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {/* Options Dropdown */}
                  {isOpen2 && (options2.length > 0 || loading2) && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-60 overflow-y-auto">
                      {loading2 ? (
                        <div className="px-4 py-3 text-xs text-stone-gray">데이터 검색 중...</div>
                      ) : (
                        options2
                          .filter((opt) => opt.id !== selectedDevice1?.id)
                          .map((opt) => (
                            <div
                              key={opt.id}
                              onClick={() => {
                                setSelectedDevice2(opt)
                                setSearchQuery2(`${opt.manufacturer} ${opt.name}`)
                                setIsOpen2(false)
                              }}
                              className="px-4 py-2.5 text-sm text-charcoal hover:bg-warm-parchment cursor-pointer transition-colors flex justify-between"
                            >
                              <div>
                                <span className="font-semibold text-ink-black">{opt.manufacturer}</span> {opt.name}
                              </div>
                              <span className="text-xs text-stone-gray">({opt.released || '출시일 미정'})</span>
                            </div>
                          ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Comparison Results Area */}
              {selectedDevice1 && selectedDevice2 ? (
                <div className="bg-white border border-linen-border rounded-cards p-8 animate-fade-in">
                  {/* Table Header */}
                  <div className="grid grid-cols-3 border-b border-linen-border pb-4 mb-2 text-sm font-semibold">
                    <div className="text-stone-gray">사양 속성</div>
                    <div className="text-ink-black text-center">
                      {selectedDevice1.manufacturer} {selectedDevice1.name}
                    </div>
                    <div className="text-ink-black text-center">
                      {selectedDevice2.manufacturer} {selectedDevice2.name}
                    </div>
                  </div>

                  {/* Rows mapping */}
                  {compareType === 'cpu' ? (
                    <div className="divide-y divide-linen-border/40">
                      <ComparisonRow label="제조사" val1={selectedDevice1.manufacturer} val2={selectedDevice2.manufacturer} />
                      <ComparisonRow label="제품명" val1={selectedDevice1.name} val2={selectedDevice2.name} />
                      <ComparisonRow label="출시일" val1={selectedDevice1.released} val2={selectedDevice2.released} />
                      <ComparisonRow label="소켓 규격" val1={selectedDevice1.socket} val2={selectedDevice2.socket} />
                      <ComparisonRow label="코어 수" val1={selectedDevice1.cores} val2={selectedDevice2.cores} unit=" Cores" />
                      <ComparisonRow label="스레드 수" val1={selectedDevice1.threads} val2={selectedDevice2.threads} unit=" Threads" />
                      <ComparisonRow label="베이스 클럭" val1={selectedDevice1.base_clock} val2={selectedDevice2.base_clock} unit=" MHz" />
                      <ComparisonRow label="L3 캐시" val1={selectedDevice1.l3_cache} val2={selectedDevice2.l3_cache} unit=" MB" />
                      <ComparisonRow label="소비전력 (TDP)" val1={selectedDevice1.tdp} val2={selectedDevice2.tdp} unit=" W" />
                    </div>
                  ) : (
                    <div className="divide-y divide-linen-border/40">
                      <ComparisonRow label="제조사" val1={selectedDevice1.manufacturer} val2={selectedDevice2.manufacturer} />
                      <ComparisonRow label="제품명" val1={selectedDevice1.name} val2={selectedDevice2.name} />
                      <ComparisonRow label="출시일" val1={selectedDevice1.released} val2={selectedDevice2.released} />
                      <ComparisonRow label="베이스 클럭" val1={selectedDevice1.base_clock} val2={selectedDevice2.base_clock} unit=" MHz" />
                      <ComparisonRow label="부스트 클럭" val1={selectedDevice1.boost_clock} val2={selectedDevice2.boost_clock} unit=" MHz" />
                      <ComparisonRow label="메모리 용량" val1={selectedDevice1.mem_size_mb} val2={selectedDevice2.mem_size_mb} unit=" MB" />
                      <ComparisonRow label="메모리 타입" val1={selectedDevice1.mem_type} val2={selectedDevice2.mem_type} />
                      <ComparisonRow label="소비전력 (TDP)" val1={selectedDevice1.tdp} val2={selectedDevice2.tdp} unit=" W" />
                      <ComparisonRow label="버스 인터페이스" val1={selectedDevice1.interface} val2={selectedDevice2.interface} />
                    </div>
                  )}
                </div>
              ) : (
                /* Empty / Idle State */
                <div className="border border-dashed border-linen-border rounded-cards p-16 text-center bg-[#faf9f5]/50">
                  <div className="text-pewter text-4xl mb-4">⇄</div>
                  <h3 className="font-anthropic-serif text-lg text-charcoal font-medium">비교할 두 대상을 선택하십시오</h3>
                  <p className="text-stone-gray text-sm mt-1 max-w-sm mx-auto">
                    상단 검색창에 모델명이나 제조사를 입력하고 목록에서 비교하고 싶은 부품을 대조 지정하십시오.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'bottleneck' && (
            <div className="space-y-8 animate-fade-in max-w-[960px] mx-auto">
              <div className="space-y-2">
                <h1 className="text-4xl font-[330] font-anthropic-serif text-ink-black leading-tight">
                  병목 계산기
                </h1>
                <p className="text-stone-gray text-sm">
                  CPU와 GPU 조합을 대입하여 장치 간 성능 균형을 연산하고 가상 매칭 병목 지표를 확인하십시오.
                </p>
              </div>

              {/* Combination Selection Bar */}
              <div className="grid md:grid-cols-2 gap-6 pt-4">
                {/* CPU Select Box */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-stone-gray mb-2">CPU 선택</label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full bg-white border border-linen-border rounded-inputs px-4 py-3 text-sm text-ink-black placeholder-stone-gray focus:border-charcoal focus:outline-none transition-colors"
                      placeholder="CPU 검색..."
                      value={simCpuQuery}
                      onChange={(e) => {
                        setSimCpuQuery(e.target.value)
                        fetchOptions('cpu', e.target.value, setSimCpuOptions, setLoadingSimCpu)
                        setIsOpenSimCpu(true)
                      }}
                      onFocus={() => {
                        setIsOpenSimCpu(true)
                        if (simCpuOptions.length === 0) {
                          fetchOptions('cpu', simCpuQuery, setSimCpuOptions, setLoadingSimCpu)
                        }
                      }}
                      onBlur={() => setTimeout(() => setIsOpenSimCpu(false), 200)}
                    />
                    {selectedSimCpu && (
                      <button
                        onClick={() => {
                          setSelectedSimCpu(null)
                          setSimCpuQuery('')
                          fetchOptions('cpu', '', setSimCpuOptions, setLoadingSimCpu)
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-gray hover:text-ink-black text-sm"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {/* Options Dropdown */}
                  {isOpenSimCpu && (simCpuOptions.length > 0 || loadingSimCpu) && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-60 overflow-y-auto">
                      {loadingSimCpu ? (
                        <div className="px-4 py-3 text-xs text-stone-gray">데이터 검색 중...</div>
                      ) : (
                        simCpuOptions.map((opt) => (
                          <div
                            key={opt.id}
                            onClick={() => {
                              setSelectedSimCpu(opt)
                              setSimCpuQuery(`${opt.manufacturer} ${opt.name}`)
                              setIsOpenSimCpu(false)
                            }}
                            className="px-4 py-2.5 text-sm text-charcoal hover:bg-warm-parchment cursor-pointer transition-colors flex justify-between"
                          >
                            <div>
                              <span className="font-semibold text-ink-black">{opt.manufacturer}</span> {opt.name}
                            </div>
                            <span className="text-xs text-stone-gray">({opt.released || '출시일 미정'})</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* GPU Select Box */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-stone-gray mb-2">GPU 선택</label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full bg-white border border-linen-border rounded-inputs px-4 py-3 text-sm text-ink-black placeholder-stone-gray focus:border-charcoal focus:outline-none transition-colors"
                      placeholder="GPU 검색..."
                      value={simGpuQuery}
                      onChange={(e) => {
                        setSimGpuQuery(e.target.value)
                        fetchOptions('gpu', e.target.value, setSimGpuOptions, setLoadingSimGpu)
                        setIsOpenSimGpu(true)
                      }}
                      onFocus={() => {
                        setIsOpenSimGpu(true)
                        if (simGpuOptions.length === 0) {
                          fetchOptions('gpu', simGpuQuery, setSimGpuOptions, setLoadingSimGpu)
                        }
                      }}
                      onBlur={() => setTimeout(() => setIsOpenSimGpu(false), 200)}
                    />
                    {selectedSimGpu && (
                      <button
                        onClick={() => {
                          setSelectedSimGpu(null)
                          setSimGpuQuery('')
                          fetchOptions('gpu', '', setSimGpuOptions, setLoadingSimGpu)
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-gray hover:text-ink-black text-sm"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {/* Options Dropdown */}
                  {isOpenSimGpu && (simGpuOptions.length > 0 || loadingSimGpu) && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-60 overflow-y-auto">
                      {loadingSimGpu ? (
                        <div className="px-4 py-3 text-xs text-stone-gray">데이터 검색 중...</div>
                      ) : (
                        simGpuOptions.map((opt) => (
                          <div
                            key={opt.id}
                            onClick={() => {
                              setSelectedSimGpu(opt)
                              setSimGpuQuery(`${opt.manufacturer} ${opt.name}`)
                              setIsOpenSimGpu(false)
                            }}
                            className="px-4 py-2.5 text-sm text-charcoal hover:bg-warm-parchment cursor-pointer transition-colors flex justify-between"
                          >
                            <div>
                              <span className="font-semibold text-ink-black">{opt.manufacturer}</span> {opt.name}
                            </div>
                            <span className="text-xs text-stone-gray">({opt.released || '출시일 미정'})</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Simulation Results Dashboard */}
              {selectedSimCpu && selectedSimGpu && bottleneckInfo ? (
                <div className="space-y-6 animate-fade-in">
                  <div className="bg-white border border-linen-border rounded-cards p-8 space-y-6">
                    <h2 className="text-xl font-normal font-anthropic-serif text-ink-black">
                      시뮬레이션 대시보드
                    </h2>

                    {/* Bottleneck Progress Bar */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-end">
                        <span className="text-sm font-semibold text-ink-black">
                          병목 지수: <span className="text-lg font-bold">{bottleneckInfo.rate}%</span>
                        </span>
                        <span className="text-xs text-stone-gray font-medium">
                          {bottleneckInfo.label}
                        </span>
                      </div>
                      <div className="w-full h-3 bg-warm-parchment rounded-full overflow-hidden border border-linen-border/55">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            bottleneckInfo.rate > 35
                              ? 'bg-rose-950/40' // muted deep red for heavy bottleneck
                              : bottleneckInfo.rate > 15
                              ? 'bg-amber-950/30' // muted warm orange for warning
                              : 'bg-dust-blue' // soft blue for balanced
                          }`}
                          style={{ width: `${bottleneckInfo.rate}%` }}
                        />
                      </div>
                    </div>

                    {/* Recommended Gaming Grade Component */}
                    {(() => {
                      if (!selectedSimCpu || !selectedSimGpu || !bottleneckInfo) return null;

                      const cpuScore = bottleneckInfo.cpuScore;
                      const gpuScore = bottleneckInfo.gpuScore;

                      const cpuYear = parseLaunchYear(selectedSimCpu.released);
                      const gpuYear = parseLaunchYear(selectedSimGpu.released);
                      const yearDiff = Math.abs(cpuYear - gpuYear);

                      let grade = "";
                      let text = "";
                      let colorClass = "";

                       if (gpuScore < 320 || cpuScore < 30) {
                         grade = "게이밍 불가";
                         text = "선택하신 부품은 현대적인 3D 그래픽 게임을 구동하기에 성능이 너무 부족합니다. 웹서핑 및 사무용에 적합한 사양입니다.";
                         colorClass = "text-rose-600 font-bold";
                       } else if (yearDiff >= 6) {
                         grade = "심각한 병목으로 인한 제한";
                         text = "두 부품 간의 세대 차이가 너무 심해 정상적인 게임 구동이 불가능합니다. 프레임 드랍과 화면 끊김(Stuttering)이 빈번하게 발생할 수 있으니 부품 균형을 맞춰주세요.";
                         colorClass = "text-amber-600 font-bold";
                       } else if (gpuScore >= 1500) {
                         grade = "4K (2160p) 게이밍 원활";
                         text = "최상급 그래픽 초고해상도 환경입니다! 4K 게이밍은 CPU 체급보다 GPU의 성능이 절대적입니다. 현재 조합은 광활한 4K 해상도에서도 부드럽고 원활한 게임 플레이가 가능합니다.";
                         colorClass = "text-[#10b981] font-bold"; // neon green
                       } else if (gpuScore >= 380) {
                         grade = "QHD (1440p) 게이밍 원활";
                         text = "선명한 화질과 부드러운 프레임을 모두 잡은 QHD 게이밍 적합 사양입니다. 대다수의 고사양 패키지 게임 및 AAA급 타이틀을 상 옵션 이상으로 쾌적하게 즐길 수 있습니다.";
                         colorClass = "text-blue-600 font-bold";
                       } else {
                         grade = "FHD (1080p) 게이밍 원활";
                         text = "가장 대중적인 FHD 해상도 환경에 최적화된 사양입니다. 이 스포츠 게임(오버워치, 리그 오브 레전드 등)을 안정적인 프레임으로 구동할 수 있으며, 가성비가 뛰어난 조합입니다.";
                         colorClass = "text-zinc-600 font-bold";
                       }

                       return (
                         <div className="border border-zinc-800 bg-white/70 backdrop-blur-md rounded-inputs p-6 space-y-2">
                           <div className="flex justify-between items-start gap-4">
                             <div className="text-base md:text-lg font-semibold text-ink-black">
                               [추천 게이밍 등급: <span className={colorClass}>{grade}</span>]
                             </div>
                             {grade === "4K (2160p) 게이밍 원활" && !bottleneckInfo.isBalanced && (
                               <div className="relative group flex items-center gap-1.5 cursor-pointer">
                                 <span className="text-[11px] md:text-xs text-stone-gray font-normal border-b border-dashed border-stone-gray/60 pb-0.5 hover:text-charcoal transition-colors">
                                   왜 병목이 있어도 4k 게이밍이 원활한가요?
                                 </span>
                                 <span className="w-4 h-4 rounded-full bg-warm-parchment border border-linen-border text-[10px] text-stone-gray flex items-center justify-center font-bold">
                                   ?
                                 </span>
                                 {/* Tooltip Popup */}
                                 <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-zinc-800 rounded-inputs p-4 shadow-lg text-xs leading-relaxed text-charcoal opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                                   <p className="font-bold text-ink-black mb-2 flex items-center gap-1">
                                     <span>💡</span> [알아두면 좋은 하드웨어 지식]
                                   </p>
                                   <p className="font-semibold text-ink-black mb-2">
                                     "어? 병목률이 높은데 4K 게이밍은 어떻게 원활한 건가요?" 하고 의아하실 수 있습니다.
                                   </p>
                                   <p className="mb-2">
                                     초고해상도인 4K(2160p) 게이밍 환경은 CPU 체급보다 그래픽카드(GPU)의 연산 능력이 절대적으로 지배하는 영역입니다. 모니터 화질이 극도로 높아지면서 GPU가 처리해야 할 일이 압도적으로 많아지기 때문에, CPU가 조금 쉬더라도 GPU 성능만 받쳐주면 프레임 저하 없이 완벽하게 구동됩니다.
                                   </p>
                                   <p>
                                     즉, 현재 조합은 CPU와 GPU의 세대 균형은 맞지 않더라도, 4K 해상도에서만큼은 그래픽카드의 깡성능 덕분에 아주 쾌적한 게임 플레이가 가능함을 의미합니다!
                                   </p>
                                 </div>
                               </div>
                             )}
                           </div>
                           <p className="text-sm leading-relaxed text-charcoal font-light">
                             {text}
                           </p>
                         </div>
                       );
                     })()}

                    {/* Feedback Explanation */}
                    <div className="text-sm leading-relaxed text-charcoal bg-warm-parchment/40 rounded-inputs p-4 border border-linen-border/40">
                      <div>{bottleneckInfo.advice}</div>
                      <div className="text-xs text-stone-gray mt-2 flex gap-4 border-t border-linen-border/20 pt-2">
                        <span>CPU 게이밍 파워: <strong>{bottleneckInfo.cpuScore}</strong></span>
                        <span>GPU 게이밍 파워: <strong>{bottleneckInfo.gpuScore}</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Diagnostic / Target Labels */}
                  <div className="bg-white border border-linen-border rounded-cards p-8 space-y-4">
                    <h3 className="text-sm font-semibold text-stone-gray">하드웨어 매칭 진단 진술</h3>
                    
                    <div className="flex flex-wrap gap-3">
                      {/* 4K Warning Label */}
                      {selectedSimGpu.mem_size_mb && selectedSimGpu.mem_size_mb <= 8192 ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-linen-border rounded-nav text-xs text-rose-950">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-950" />
                          <strong>4K 환경 부적합</strong> (그래픽 메모리 8GB 이하)
                        </div>
                      ) : null}

                       {/* High Refresh Rate FPS Label */}
                       {selectedSimCpu.l3_cache && (selectedSimCpu.l3_cache >= 90000 || selectedSimCpu.l3_cache >= 90) ? (
                         <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-dust-blue/30 border border-linen-border rounded-nav text-xs text-ink-black">
                           <span className="w-1.5 h-1.5 rounded-full bg-ink-black" />
                           <strong>고주사율 FPS 게임 최적화</strong> (L3 캐시 90MB 이상)
                         </div>
                       ) : null}

                      {/* Optimal Gaming Balance Badge */}
                      {bottleneckInfo.isBalanced ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-dust-blue border border-linen-border rounded-nav text-xs text-ink-black font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-ink-black" />
                          게이밍 최적 밸런스 조합
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Save Action Button */}
                  <div className="flex justify-center pt-2">
                    <button
                      onClick={handleSaveBuild}
                      className="px-6 py-3 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
                    >
                      이 조합 저장하기
                    </button>
                  </div>
                </div>
              ) : (
                /* Empty State */
                <div className="border border-dashed border-linen-border rounded-cards p-16 text-center bg-[#faf9f5]/50">
                  <div className="text-pewter text-4xl mb-4">⚙</div>
                  <h3 className="font-anthropic-serif text-lg text-charcoal font-medium">연산 대상을 선택하십시오</h3>
                  <p className="text-stone-gray text-sm mt-1 max-w-sm mx-auto">
                    CPU와 GPU 장치를 각각 1개씩 검색하여 지정하면 실시간으로 연산 결과 대시보드가 활성화됩니다.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="space-y-8 animate-fade-in max-w-[960px] mx-auto">
              <div className="space-y-2">
                <h1 className="text-4xl font-[330] font-anthropic-serif text-ink-black leading-tight">
                  내 저장소
                </h1>
                <p className="text-stone-gray text-sm">
                  저장된 CPU 및 GPU 시뮬레이션 조합 목록과 실시간 병목 현상 진단 지표를 관리합니다.
                </p>
              </div>

              {!user ? (
                /* Unauthenticated State */
                <div className="border border-dashed border-linen-border rounded-cards p-16 text-center bg-[#faf9f5]/50">
                  <div className="text-pewter text-4xl mb-4">🔒</div>
                  <h3 className="font-anthropic-serif text-lg text-charcoal font-medium">로그인이 필요한 기능입니다</h3>
                  <p className="text-stone-gray text-sm mt-1 max-w-sm mx-auto mb-6">
                    내 저장소 서비스를 이용하려면 구글 계정으로 로그인해 주십시오.
                  </p>
                  <button
                    onClick={() => setShowLoginModal(true)}
                    className="px-6 py-2.5 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
                  >
                    로그인 하기
                  </button>
                </div>
              ) : loadingSavedBuilds ? (
                /* Loading State */
                <div className="py-16 text-center text-stone-gray text-sm">저장된 조합을 불러오는 중...</div>
              ) : savedBuilds.length === 0 ? (
                /* Empty Saved List */
                <div className="border border-dashed border-linen-border rounded-cards p-16 text-center bg-[#faf9f5]/50">
                  <div className="text-pewter text-4xl mb-4">📥</div>
                  <h3 className="font-anthropic-serif text-lg text-charcoal font-medium">저장된 조합이 없습니다</h3>
                  <p className="text-stone-gray text-sm mt-1 max-w-sm mx-auto mb-6">
                    병목 계산기 탭에서 분석 대상을 선택한 뒤 '내 실험실에 저장하기'를 클릭하십시오.
                  </p>
                  <button
                    onClick={() => setActiveTab('bottleneck')}
                    className="px-6 py-2.5 bg-charcoal hover:bg-ink-black text-white text-[15px] font-[430] rounded-buttons transition-colors duration-150"
                  >
                    계산기로 이동
                  </button>
                </div>
              ) : (
                /* Saved Builds Grid List */
                <div className="grid md:grid-cols-2 gap-6 pt-4">
                  {savedBuilds.map((build, index) => {
                    const isEditing = editingBuildId === build.id
                    const buildBottleneck = calculateBottleneckForBuild(
                      isEditing ? selectedEditCpu : build.cpu,
                      isEditing ? selectedEditGpu : build.gpu
                    )

                    return (
                      <div key={build.id} className="bg-white border border-linen-border rounded-cards p-6 space-y-4 flex flex-col justify-between transition-colors hover:border-cool-stone">
                        <div className="space-y-4">
                          {/* Card Header */}
                          <div className="flex justify-between items-center border-b border-linen-border/40 pb-3">
                            <span className="text-xs font-semibold text-stone-gray">
                              조합 #{savedBuilds.length - index} ({new Date(build.created_at).toLocaleDateString('ko-KR')})
                            </span>
                            <button
                              onClick={() => handleDeleteBuild(build.id)}
                              className="text-stone-gray hover:text-rose-950 transition-colors text-sm"
                              title="삭제"
                            >
                              ✕
                            </button>
                          </div>

                          {/* Card Body - Hardware Specs Info / Edit Mode */}
                          {isEditing ? (
                            <div className="space-y-3">
                              {/* Edit CPU Select Box */}
                              <div className="relative">
                                <label className="block text-[11px] font-semibold text-stone-gray mb-1">CPU 변경</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsOpenEditCpu(!isOpenEditCpu)
                                    setIsOpenEditGpu(false)
                                    if (!isOpenEditCpu) {
                                      fetchOptions('cpu', '', setEditCpuOptions, setLoadingEditCpu)
                                    }
                                  }}
                                  className="w-full bg-white border border-linen-border rounded-inputs px-3 py-2 text-xs text-ink-black text-left flex justify-between items-center hover:border-charcoal transition-colors focus:outline-none"
                                >
                                  <span className="truncate">{selectedEditCpu ? `${selectedEditCpu.manufacturer} ${selectedEditCpu.name}` : 'CPU 선택...'}</span>
                                  <span className="text-[10px] text-stone-gray select-none">▼</span>
                                </button>
                                {isOpenEditCpu && (
                                  <div className="absolute z-20 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-40 overflow-y-auto text-xs">
                                    {loadingEditCpu ? (
                                      <div className="px-3 py-2 text-stone-gray">불러오는 중...</div>
                                    ) : (
                                      editCpuOptions.map((opt) => (
                                        <div
                                          key={opt.id}
                                          onClick={() => {
                                            setSelectedEditCpu(opt)
                                            setIsOpenEditCpu(false)
                                          }}
                                          className={`px-3 py-2 text-charcoal hover:bg-warm-parchment cursor-pointer ${selectedEditCpu?.id === opt.id ? 'bg-warm-parchment font-semibold' : ''}`}
                                        >
                                          <strong>{opt.manufacturer}</strong> {opt.name}
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Edit GPU Select Box */}
                              <div className="relative">
                                <label className="block text-[11px] font-semibold text-stone-gray mb-1">GPU 변경</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsOpenEditGpu(!isOpenEditGpu)
                                    setIsOpenEditCpu(false)
                                    if (!isOpenEditGpu) {
                                      fetchOptions('gpu', '', setEditGpuOptions, setLoadingEditGpu)
                                    }
                                  }}
                                  className="w-full bg-white border border-linen-border rounded-inputs px-3 py-2 text-xs text-ink-black text-left flex justify-between items-center hover:border-charcoal transition-colors focus:outline-none"
                                >
                                  <span className="truncate">{selectedEditGpu ? `${selectedEditGpu.manufacturer} ${selectedEditGpu.name}` : 'GPU 선택...'}</span>
                                  <span className="text-[10px] text-stone-gray select-none">▼</span>
                                </button>
                                {isOpenEditGpu && (
                                  <div className="absolute z-20 w-full mt-1 bg-white border border-linen-border rounded-inputs shadow-md max-h-40 overflow-y-auto text-xs">
                                    {loadingEditGpu ? (
                                      <div className="px-3 py-2 text-stone-gray">불러오는 중...</div>
                                    ) : (
                                      editGpuOptions.map((opt) => (
                                        <div
                                          key={opt.id}
                                          onClick={() => {
                                            setSelectedEditGpu(opt)
                                            setIsOpenEditGpu(false)
                                          }}
                                          className={`px-3 py-2 text-charcoal hover:bg-warm-parchment cursor-pointer ${selectedEditGpu?.id === opt.id ? 'bg-warm-parchment font-semibold' : ''}`}
                                        >
                                          <strong>{opt.manufacturer}</strong> {opt.name}
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-4 text-xs">
                              {/* CPU Specs View */}
                              <div className="space-y-1 bg-warm-parchment/40 rounded-inputs p-3 border border-linen-border/40">
                                <span className="font-semibold text-stone-gray text-[10px] block">CPU</span>
                                <div className="font-bold text-ink-black truncate">{build.cpu?.manufacturer} {build.cpu?.name}</div>
                                <div className="text-stone-gray">{build.cpu?.cores}C/{build.cpu?.threads}T | {build.cpu?.tdp}W</div>
                              </div>

                              {/* GPU Specs View */}
                              <div className="space-y-1 bg-warm-parchment/40 rounded-inputs p-3 border border-linen-border/40">
                                <span className="font-semibold text-stone-gray text-[10px] block">GPU</span>
                                <div className="font-bold text-ink-black truncate">{build.gpu?.manufacturer} {build.gpu?.name}</div>
                                <div className="text-stone-gray">{build.gpu?.mem_size_mb ? `${Math.round(build.gpu.mem_size_mb/1024)}GB` : '정보 없음'} | {build.gpu?.tdp}W</div>
                              </div>
                            </div>
                          )}

                          {/* Bottleneck Gauge inside Card */}
                          {buildBottleneck && (
                            <div className="space-y-2 bg-[#faf9f5]/70 p-3 rounded-inputs border border-linen-border/50">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-medium text-ink-black">병목 지수: <strong>{buildBottleneck.rate}%</strong></span>
                                <span className="text-[10px] text-stone-gray font-light truncate max-w-[160px]">{buildBottleneck.label}</span>
                              </div>
                              <div className="w-full h-2 bg-warm-parchment rounded-full overflow-hidden border border-linen-border/40">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    buildBottleneck.rate > 35
                                      ? 'bg-rose-950/40'
                                      : buildBottleneck.rate > 15
                                      ? 'bg-amber-950/30'
                                      : 'bg-dust-blue'
                                  }`}
                                  style={{ width: `${buildBottleneck.rate}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Card Actions */}
                        <div className="flex gap-2 pt-4 justify-end">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => setEditingBuildId(null)}
                                className="px-3 py-1.5 border border-linen-border text-charcoal hover:border-cool-stone text-xs font-medium rounded-buttons transition-colors"
                              >
                                취소
                              </button>
                              <button
                                onClick={() => handleUpdateBuild(build.id)}
                                className="px-4 py-1.5 bg-charcoal hover:bg-ink-black text-white text-xs font-medium rounded-buttons transition-colors"
                              >
                                저장
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedEditCpu(build.cpu)
                                setSelectedEditGpu(build.gpu)
                                setEditCpuQuery(`${build.cpu?.manufacturer} ${build.cpu?.name}`)
                                setEditGpuQuery(`${build.gpu?.manufacturer} ${build.gpu?.name}`)
                                setEditingBuildId(build.id)
                              }}
                              className="px-4 py-1.5 border border-linen-border text-charcoal hover:border-cool-stone text-xs font-medium rounded-buttons transition-colors"
                            >
                              장치 변경
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Login Modal Dialog */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-ink-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-linen-border rounded-cards p-8 max-w-md w-full space-y-6 animate-scale-up relative">
            {/* Close Button */}
            <button
              onClick={() => setShowLoginModal(false)}
              className="absolute top-4 right-4 text-stone-gray hover:text-ink-black transition-colors duration-150 p-1"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="space-y-2">
              <h3 className="font-anthropic-serif text-2xl text-ink-black font-[400] tracking-tight">
                실험실 로그인
              </h3>
              <p className="text-stone-gray text-sm leading-relaxed">
                구글 소셜 로그인을 통해 내 저장소 및 시뮬레이션 기록을 실시간으로 관리하고 동기화할 수 있습니다.
              </p>
            </div>

            {/* Google Login Button */}
            <div className="pt-2">
              <button
                onClick={() => {
                  signInWithGoogle()
                }}
                className="w-full bg-white hover:border-charcoal border border-linen-border text-charcoal text-[15px] font-[430] py-3 px-4 rounded-buttons transition-colors duration-150 flex items-center justify-center gap-3"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.68 1.54 14.98 1 12 1 7.35 1 3.37 3.67 1.39 7.56l3.89 3.02C6.2 7.71 8.87 5.04 12 5.04z" />
                  <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.35H12v4.51h6.48c-.29 1.48-1.14 2.73-2.42 3.57l3.86 3c2.26-2.09 3.57-5.16 3.57-8.73z" />
                  <path fill="#FBBC05" d="M5.28 14.78a7.07 7.07 0 0 1 0-4.56L1.39 7.2A11.94 11.94 0 0 0 1 12c0 1.74.37 3.39 1.03 4.9l4.25-3.12z" />
                  <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.86-3c-1.08.72-2.45 1.16-4.1 1.16-3.13 0-5.8-2.67-6.72-5.54l-3.89 3.02C3.37 20.33 7.35 23 12 23z" />
                </svg>
                Google 계정으로 로그인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
