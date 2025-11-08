import { NextRequest, NextResponse } from 'next/server'

interface RodizioCheckRequest {
  plate: string
  city: string
  date?: string
  time?: string
}

interface RodizioCheckResponse {
  canDrive: boolean
  reason: string
  details: string
  restrictions: {
    isRestricted: boolean
    isRestrictedTime: boolean
    restrictedDigits: number[]
    currentDay: string
    currentHour: number
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: RodizioCheckRequest = await request.json()
    const { plate, city, date, time } = body

    if (!plate || !city) {
      return NextResponse.json(
        { error: 'Placa e cidade são obrigatórios' },
        { status: 400 }
      )
    }

    // Limpar e formatar a placa
    const cleanPlate = plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    
    // Validar formato da placa
    const oldFormat = /^[A-Z]{3}[0-9]{4}$/
    const newFormat = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/
    
    if (!oldFormat.test(cleanPlate) && !newFormat.test(cleanPlate)) {
      return NextResponse.json({
        canDrive: false,
        reason: "Formato inválido",
        details: "A placa deve estar no formato ABC-1234 ou ABC-1D23",
        restrictions: {
          isRestricted: false,
          isRestrictedTime: false,
          restrictedDigits: [],
          currentDay: '',
          currentHour: 0
        }
      })
    }

    // Obter data e hora
    const checkDate = date ? new Date(date) : new Date()
    const checkTime = time ? new Date(`2000-01-01T${time}`) : new Date()
    
    const currentDay = checkDate.getDay() // 0 = domingo, 1 = segunda, etc.
    const currentHour = checkTime.getHours()

    // Mapear dias da semana para dígitos
    const dayToDigits: { [key: number]: number[] } = {
      1: [1, 2], // Segunda
      2: [3, 4], // Terça
      3: [5, 6], // Quarta
      4: [7, 8], // Quinta
      5: [9, 0], // Sexta
    }

    const lastDigit = parseInt(cleanPlate.slice(-1))
    const restrictedDigits = dayToDigits[currentDay] || []
    const isRestricted = restrictedDigits.includes(lastDigit)
    
    // Horários de rodízio por cidade
    const rodizioHours = {
      'sp': { start: 7, end: 20 }, // São Paulo: 7h às 20h
      'rj': { start: 7, end: 18 }  // Rio de Janeiro: 7h às 18h
    }
    
    const hours = rodizioHours[city as keyof typeof rodizioHours] || rodizioHours.sp
    const isRestrictedTime = currentHour >= hours.start && currentHour <= hours.end
    const canDrive = !isRestricted || !isRestrictedTime

    const cityName = city === 'sp' ? 'São Paulo' : 'Rio de Janeiro'
    const dayNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
    const currentDayName = dayNames[currentDay]

    let reason = ''
    let details = ''

    if (canDrive) {
      if (!isRestricted) {
        reason = "Pode circular"
        details = `Seu veículo não está restrito hoje em ${cityName}.`
      } else {
        reason = "Pode circular"
        details = `Fora do horário de rodízio em ${cityName} (${hours.start}h às ${hours.end}h).`
      }
    } else {
      reason = "Circulação restrita"
      details = `Seu veículo está restrito hoje (${currentDayName}) no horário de ${hours.start}h às ${hours.end}h em ${cityName}.`
    }

    const response: RodizioCheckResponse = {
      canDrive,
      reason,
      details,
      restrictions: {
        isRestricted,
        isRestrictedTime,
        restrictedDigits,
        currentDay: currentDayName,
        currentHour
      }
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Erro na verificação de rodízio:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'API de verificação de rodízio veicular',
    endpoints: {
      POST: 'Verificar restrições de rodízio',
      parameters: {
        plate: 'Placa do veículo (ABC-1234 ou ABC-1D23)',
        city: 'Cidade (sp ou rj)',
        date: 'Data para verificação (opcional, formato ISO)',
        time: 'Hora para verificação (opcional, formato HH:MM)'
      }
    }
  })
}
