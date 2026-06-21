import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') // 'cpu' | 'gpu'
    const query = searchParams.get('q') || ''

    if (type !== 'cpu' && type !== 'gpu') {
      return NextResponse.json({ error: 'Invalid type parameter. Must be "cpu" or "gpu".' }, { status: 400 })
    }

    // Initialize administrative client on the server side using Service Role Key
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    let dbQuery = supabase.from(type).select('*')

    if (query) {
      dbQuery = dbQuery.or(`name.ilike.%${query}%,manufacturer.ilike.%${query}%`)
    }

    // Sort by released date descending (newest first)
    const { data, error } = await dbQuery.order('released', { ascending: false }).limit(100)

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
