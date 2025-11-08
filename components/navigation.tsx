"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { MapPin, Route, BarChart3 } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import Image from "next/image"

const Navigation = () => {
  const pathname = usePathname()

  const getNavItems = () => {
    if (pathname === "/rodizio") {
      return [
        {
          name: "GPS",
          href: "/map",
          icon: MapPin,
          description: "Mapas e rotas GPS"
        },
        {
          name: "Dashboard",
          href: "/dashboard",
          icon: BarChart3,
          description: "Gráficos e dados sobre tendências de roubo"
        }
      ]
    }
    
    return [
      {
        name: "GPS",
        href: "/map",
        icon: MapPin,
        description: "Mapas e rotas GPS"
      },
      {
        name: "Rodízio",
        href: "/rodizio",
        icon: Route,
        description: "Horários de rodízio e rotas permitidas"
      }
    ]
  }

  const navItems = getNavItems()

  return (
    <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <Image
              src="/logo-neoroute-dark.png"
              alt="NeoRoute Logo Dark"
              width={120}
              height={40}
              className="hidden dark:block"
            />
            <Image
              src="/logo-neoroute-light.png"
              alt="NeoRoute Logo Light"
              width={120}
              height={40}
              className="block dark:hidden"
            />
          </Link>

          {/* Navigation Items - Center */}
          <div className="absolute left-1/2 transform -translate-x-1/2 flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                    isActive 
                      ? "bg-accent text-accent-foreground" 
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.name}</span>
                </Link>
              )
            })}
          </div>

          {/* Theme Toggle */}
          <div className="flex items-center">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  )
}

export default Navigation
