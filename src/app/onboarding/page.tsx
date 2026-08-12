'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { MessageSquare, CheckCircle, AlertCircle } from 'lucide-react'

export default function OnboardingPage() {
  const [accountName, setAccountName] = useState('')
  const [subdomain, setSubdomain] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)
  const [subdomainAvailable, setSubdomainAvailable] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [hasSession, setHasSession] = useState(false)

  const router = useRouter()
  const supabase = createClient()

  // Check session on mount
  useEffect(() => {
    if (initialized) return
    void supabase.auth.getUser().then(({ data: { user } }) => {
      setHasSession(!!user)
      setInitialized(true)
      if (!user) {
        router.replace('/login')
      }
    })
  }, [initialized, supabase, router])

  const checkSubdomain = useCallback(async () => {
    if (!subdomain.trim() || subdomain.length < 3) return
    setChecking(true)
    setSubdomainAvailable(null)
    setError(null)

    try {
      const res = await fetch('/api/onboarding/check-subdomain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subdomain: subdomain.toLowerCase().trim() }),
      })

      const data = await res.json()
      if (res.ok) {
        setSubdomainAvailable(data.available)
        if (!data.available) {
          setError(data.suggestion || 'This subdomain is not available')
        }
      } else {
        setSubdomainAvailable(false)
        setError('Could not check subdomain availability')
      }
    } catch {
      setSubdomainAvailable(false)
      setError('Could not check subdomain availability')
    } finally {
      setChecking(false)
    }
  }, [subdomain])

  // Debounced subdomain check
  useEffect(() => {
    if (subdomain.length >= 3 && subdomain === subdomain.toLowerCase() && !subdomain.includes(' ')) {
      const timer = setTimeout(() => {
        void checkSubdomain()
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [subdomain, checkSubdomain])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!accountName.trim()) {
      setError('Account name is required')
      return
    }

    if (!subdomain.trim()) {
      setError('Subdomain is required')
      return
    }

    if (subdomainAvailable === false) {
      setError('Please choose an available subdomain')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_name: accountName.trim(),
          subdomain: subdomain.toLowerCase().trim(),
        }),
      })

      if (res.ok) {
        console.log('[onboarding] account created, redirecting to /dashboard')
        setLoading(false)
        window.location.href = '/dashboard'
        return
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Failed to create account')
      }
    } catch {
      setError('Failed to create account')
    } finally {
      setLoading(false)
    }
  }

  // Show loading while checking session
  if (!initialized || !hasSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-border bg-card">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <MessageSquare className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl text-foreground">
            Create your account
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            One last step — tell us your company name and pick a unique
            subdomain. You get a 14-day free trial, no credit card needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="accountName" className="text-muted-foreground">
                Account name
              </Label>
              <Input
                id="accountName"
                type="text"
                placeholder="Acme Inc."
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                required
                maxLength={80}
                className="border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="subdomain" className="text-muted-foreground">
                Subdomain
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="subdomain"
                  type="text"
                  placeholder="acme"
                  value={subdomain}
                  onChange={(e) => {
                    const v = e.target.value.toLowerCase().replace(/\s/g, '')
                    setSubdomain(v)
                    setSubdomainAvailable(null)
                    setError(null)
                  }}
                  required
                  minLength={3}
                  maxLength={30}
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
                <span className="text-sm text-muted-foreground">
                  .app.wazdeal.com
                </span>
              </div>
              {subdomain.length >= 3 && subdomain.length <= 30 && (
                <div className="flex items-center gap-2 text-xs">
                  {checking && <span className="animate-pulse">Checking availability...</span>}
                  {!checking && subdomainAvailable === true && (
                    <span className="flex items-center gap-1 text-green-500">
                      <CheckCircle className="h-3 w-3" />
                      Available
                    </span>
                  )}
                  {!checking && subdomainAvailable === false && (
                    <span className="text-red-500">Not available</span>
                  )}
                </div>
              )}
            </div>

            <Button
              type="submit"
              disabled={loading || subdomainAvailable === false}
              className="mt-2 h-10 w-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create account & start trial'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

