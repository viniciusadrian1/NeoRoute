import { NextRequest, NextResponse } from 'next/server'

interface RouteOptimizerRequest {
  origin: string
  destination: string
  plate?: string
  city?: string
  departureTime?: string
}

interface RouteOption {
  summary: string
  distance: string
  duration: string
}

export async function POST(request: NextRequest) {
  try {
    const body: RouteOptimizerRequest = await request.json()
    const { origin, destination } = body

    if (!origin || !destination) {
      return NextResponse.json(
        { error: 'Origem e destino são obrigatórios' },
        { status: 400 }
      )
    }

    // Gerar três opções fixas (mock) sem considerar rodízio
    const routeOptions: RouteOption[] = [
      { summary: 'Rota mais segura', distance: '16.0 km', duration: '30 min' },
      { summary: 'Rota mais rápida', distance: '15.2 km', duration: '25 min' },
      { summary: 'Rota mais curta', distance: '13.8 km', duration: '33 min' },
    ]

    return NextResponse.json({
      origin,
      destination,
      routeOptions,
      recommendation: 'Sugerimos a rota mais segura para reduzir riscos'
    })

  } catch (error) {
    console.error('Erro na otimização de rota:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'API de otimização de rotas',
    endpoints: {
      POST: 'Otimizar rota retornando opções: mais segura, mais rápida e mais curta',
      parameters: {
        origin: 'Endereço de origem',
        destination: 'Endereço de destino',
        departureTime: 'Horário de partida (opcional, formato ISO)'
      }
    }
  })
}
