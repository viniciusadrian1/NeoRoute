"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, MapPin, Car, AlertTriangle, CheckCircle } from "lucide-react"
import { useState, useEffect } from "react"

// Dados mockados para demonstração
const rodizioData = {
  "São Paulo": {
    days: {
      "Segunda-feira": { plates: "1 e 2", hours: "07h às 10h e 17h às 20h" },
      "Terça-feira": { plates: "3 e 4", hours: "07h às 10h e 17h às 20h" },
      "Quarta-feira": { plates: "5 e 6", hours: "07h às 10h e 17h às 20h" },
      "Quinta-feira": { plates: "7 e 8", hours: "07h às 10h e 17h às 20h" },
      "Sexta-feira": { plates: "9 e 0", hours: "07h às 10h e 17h às 20h" },
    },
    exceptions: ["Veículos de emergência", "Transporte público", "Veículos elétricos"],
    fine: "R$ 130,16 + 3 pontos na CNH"
  },
  "Rio de Janeiro": {
    days: {
      "Segunda-feira": { plates: "1 e 2", hours: "07h às 18h" },
      "Terça-feira": { plates: "3 e 4", hours: "07h às 18h" },
      "Quarta-feira": { plates: "5 e 6", hours: "07h às 18h" },
      "Quinta-feira": { plates: "7 e 8", hours: "07h às 18h" },
      "Sexta-feira": { plates: "9 e 0", hours: "07h às 18h" },
    },
    exceptions: ["Veículos de emergência", "Transporte público"],
    fine: "R$ 195,23 + 4 pontos na CNH"
  }
}

export default function Rodizio() {
  const [currentTime, setCurrentTime] = useState<Date | null>(null)
  const [currentDay, setCurrentDay] = useState<string>("")
  const [currentHour, setCurrentHour] = useState<number>(0)
  
  // Estados para o verificador de placa
  const [plate, setPlate] = useState<string>("")
  const [city, setCity] = useState<string>("sp")
  const [verificationResult, setVerificationResult] = useState<{
    canDrive: boolean
    reason: string
    details: string
  } | null>(null)

  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      setCurrentTime(now)
      setCurrentDay(now.toLocaleDateString('pt-BR', { weekday: 'long' }))
      setCurrentHour(now.getHours())
    }

    // Atualizar imediatamente
    updateTime()
    
    // Atualizar a cada minuto
    const interval = setInterval(updateTime, 60000)
    
    return () => clearInterval(interval)
  }, [])

  // Não renderizar até que o tempo seja carregado no cliente
  if (!currentTime) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Rodízio Veicular</h1>
          <p className="text-muted-foreground">
            Carregando informações...
          </p>
        </div>
      </div>
    )
  }

  const getPlateStatus = (plate: string) => {
    const lastDigit = parseInt(plate.slice(-1))
    const today = new Date().getDay() // 0 = domingo, 1 = segunda, etc.
    
    // Mapear dias da semana para dígitos
    const dayToDigits: { [key: number]: number[] } = {
      1: [1, 2], // Segunda
      2: [3, 4], // Terça
      3: [5, 6], // Quarta
      4: [7, 8], // Quinta
      5: [9, 0], // Sexta
    }
    
    const restrictedDigits = dayToDigits[today] || []
    const isRestricted = restrictedDigits.includes(lastDigit)
    const isRestrictedTime = currentHour >= 7 && currentHour <= 20
    
    return {
      isRestricted,
      isRestrictedTime,
      canDrive: !isRestricted || !isRestrictedTime
    }
  }

  const verifyPlate = () => {
    if (!plate.trim()) {
      setVerificationResult({
        canDrive: false,
        reason: "Placa inválida",
        details: "Por favor, digite uma placa válida"
      })
      return
    }

    // Limpar e formatar a placa
    const cleanPlate = plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    
    // Validar formato da placa (ABC1234 ou ABC1D23)
    const oldFormat = /^[A-Z]{3}[0-9]{4}$/
    const newFormat = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/
    
    if (!oldFormat.test(cleanPlate) && !newFormat.test(cleanPlate)) {
      setVerificationResult({
        canDrive: false,
        reason: "Formato inválido",
        details: "A placa deve estar no formato ABC-1234 ou ABC-1D23"
      })
      return
    }

    const status = getPlateStatus(cleanPlate)
    const cityName = city === 'sp' ? 'São Paulo' : 'Rio de Janeiro'
    
    if (status.canDrive) {
      if (!status.isRestricted) {
        setVerificationResult({
          canDrive: true,
          reason: "Pode circular",
          details: `Seu veículo não está restrito hoje em ${cityName}.`
        })
      } else {
        setVerificationResult({
          canDrive: true,
          reason: "Pode circular",
          details: `Fora do horário de rodízio em ${cityName} (7h às 20h).`
        })
      }
    } else {
      const dayNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
      const currentDayName = dayNames[new Date().getDay()]
      
      setVerificationResult({
        canDrive: false,
        reason: "Circulação restrita",
        details: `Seu veículo está restrito hoje (${currentDayName}) no horário de 7h às 20h em ${cityName}.`
      })
    }
  }

  const formatPlate = (value: string) => {
    // Remove caracteres não alfanuméricos
    const cleanValue = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    
    // Limita a 7 caracteres
    const limitedValue = cleanValue.slice(0, 7)
    
    // Formata baseado no tamanho
    if (limitedValue.length <= 3) {
      return limitedValue
    } else if (limitedValue.length <= 7) {
      return limitedValue.slice(0, 3) + '-' + limitedValue.slice(3)
    }
    
    return limitedValue.slice(0, 3) + '-' + limitedValue.slice(3, 7)
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Rodízio Veicular</h1>
        <p className="text-muted-foreground">
          Informações sobre horários de rodízio e rotas permitidas
        </p>
      </div>

      {/* Status Atual */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dia Atual</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{currentDay}</div>
            <p className="text-xs text-muted-foreground">
              {currentTime.toLocaleDateString('pt-BR')}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Horário Atual</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <p className="text-xs text-muted-foreground">
              {currentHour >= 7 && currentHour <= 20 ? "Período de rodízio" : "Fora do período"}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status Geral</CardTitle>
            <Car className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentHour >= 7 && currentHour <= 20 ? "Restrito" : "Liberado"}
            </div>
            <p className="text-xs text-muted-foreground">
              {currentHour >= 7 && currentHour <= 20 ? "Rodízio ativo" : "Circulação livre"}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Multa</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">R$ 130,16</div>
            <p className="text-xs text-muted-foreground">
              + 3 pontos na CNH
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Verificador de Placa */}
      <Card>
        <CardHeader>
          <CardTitle>Verificador de Placa</CardTitle>
          <CardDescription>
            Digite sua placa para verificar se pode circular agora
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Placa do Veículo</label>
                <input 
                  type="text" 
                  placeholder="ABC-1234" 
                  value={plate}
                  onChange={(e) => setPlate(formatPlate(e.target.value))}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm"
                  maxLength={8}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Cidade</label>
                <select 
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm"
                >
                  <option value="sp">São Paulo</option>
                  <option value="rj">Rio de Janeiro</option>
                </select>
              </div>
              <div className="flex items-end">
                <button 
                  onClick={verifyPlate}
                  className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                >
                  Verificar
                </button>
              </div>
            </div>
            
            {/* Resultado da verificação */}
            {verificationResult && (
              <div className={`p-4 border rounded-lg ${
                verificationResult.canDrive 
                  ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800' 
                  : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800'
              }`}>
                <div className="flex items-center space-x-2">
                  {verificationResult.canDrive ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                  )}
                  <span className={`font-medium ${
                    verificationResult.canDrive ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
                  }`}>
                    {verificationResult.reason}
                  </span>
                </div>
                <p className={`text-sm mt-1 ${
                  verificationResult.canDrive ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
                }`}>
                  {verificationResult.details}
                </p>
              </div>
            )}
            
            {!verificationResult && (
              <div className="p-4 border rounded-lg bg-muted/50">
                <div className="flex items-center space-x-2">
                  <Car className="h-5 w-5 text-muted-foreground" />
                  <span className="font-medium text-muted-foreground">Aguardando verificação</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Digite sua placa e clique em "Verificar" para saber se pode circular.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Regras por Cidade */}
      <div className="grid gap-6 md:grid-cols-2">
        {Object.entries(rodizioData).map(([city, data]) => (
          <Card key={city}>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <MapPin className="h-5 w-5" />
                <span>{city}</span>
              </CardTitle>
              <CardDescription>
                Regras de rodízio veicular
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Dias da semana */}
              <div>
                <h4 className="font-semibold mb-2">Dias da Semana</h4>
                <div className="space-y-2">
                  {Object.entries(data.days).map(([day, info]) => (
                    <div key={day} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                      <span className="text-sm font-medium">{day}</span>
                      <div className="text-right">
                        <Badge variant="outline" className="text-xs">
                          {info.plates}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">
                          {info.hours}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exceções */}
              <div>
                <h4 className="font-semibold mb-2">Exceções</h4>
                <ul className="space-y-1">
                  {data.exceptions.map((exception, index) => (
                    <li key={index} className="text-sm text-muted-foreground flex items-center space-x-2">
                      <div className="w-1 h-1 bg-muted-foreground rounded-full"></div>
                      <span>{exception}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Multa */}
              <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 rounded-lg">
                <h4 className="font-semibold text-red-800 dark:text-red-200 mb-1">Multa por Infração</h4>
                <p className="text-sm text-red-700 dark:text-red-300">{data.fine}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Dicas e Informações */}
      <Card>
        <CardHeader>
          <CardTitle>Dicas Importantes</CardTitle>
          <CardDescription>
            Informações úteis sobre o rodízio veicular
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-semibold text-green-700 dark:text-green-400">✅ O que é permitido:</h4>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-green-500 rounded-full mt-2"></div>
                  <span>Circular fora dos horários de rodízio</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-green-500 rounded-full mt-2"></div>
                  <span>Veículos de emergência sempre podem circular</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-green-500 rounded-full mt-2"></div>
                  <span>Transporte público está liberado</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-green-500 rounded-full mt-2"></div>
                  <span>Finais de semana são livres</span>
                </li>
              </ul>
            </div>
            
            <div className="space-y-3">
              <h4 className="font-semibold text-red-700 dark:text-red-400">⚠️ Atenção:</h4>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-red-500 rounded-full mt-2"></div>
                  <span>Multa aplicada mesmo em feriados</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-red-500 rounded-full mt-2"></div>
                  <span>Pontos na CNH são descontados</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-red-500 rounded-full mt-2"></div>
                  <span>Fiscalização por câmeras e agentes</span>
                </li>
                <li className="flex items-start space-x-2">
                  <div className="w-1 h-1 bg-red-500 rounded-full mt-2"></div>
                  <span>Regras podem variar por cidade</span>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
