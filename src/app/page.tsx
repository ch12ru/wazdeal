import Link from "next/link";
import {
  MessageSquare,
  Users,
  Zap,
  Radio,
  Crown,
  Sparkles,
  Check,
  ArrowRight,
  Shield,
  Globe,
  BarChart3,
  Clock,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    price: 49,
    yearly: 490,
    description: "For small teams getting started",
    icon: <Zap className="h-5 w-5" />,
    features: [
      "3 team members",
      "5,000 contacts",
      "5,000 broadcasts/month",
      "Shared inbox",
      "Basic automations",
      "Visual pipeline",
      "Analytics dashboard",
    ],
    cta: "Start free trial",
    popular: false,
  },
  {
    id: "professional",
    name: "Professional",
    price: 99,
    yearly: 990,
    description: "For growing teams that want AI-powered productivity",
    icon: <Sparkles className="h-5 w-5" />,
    features: [
      "10 team members",
      "50,000 contacts",
      "50,000 broadcasts/month",
      "AI drafts & auto-reply",
      "Auto-translate (AR/EN)",
      "Advanced analytics",
      "Priority support",
    ],
    cta: "Start free trial",
    popular: true,
  },
  {
    id: "business",
    name: "Business",
    price: 199,
    yearly: 1990,
    description: "For teams that need scale and custom integrations",
    icon: <Crown className="h-5 w-5" />,
    features: [
      "Unlimited team members",
      "Unlimited contacts",
      "Unlimited broadcasts",
      "API access",
      "Custom domain",
      "Dedicated support",
      "Custom integrations",
    ],
    cta: "Contact sales",
    popular: false,
  },
];

const FEATURES = [
  {
    title: "Multi-agent shared inbox",
    description:
      "Every rep sees every chat. Assignment rules by language, intent, or availability. No more 'who's replying to this?'",
    icon: <Users className="h-5 w-5" />,
  },
  {
    title: "AI drafts & auto-reply",
    description:
      "AI suggests replies based on your knowledge base. Agents review and send — 3x faster response times.",
    icon: <Sparkles className="h-5 w-5" />,
  },
  {
    title: "Broadcast campaigns",
    description:
      "Meta-approved templates to opted-in lists. Delivery, open, and click tracking. Attribution back to conversions.",
    icon: <Radio className="h-5 w-5" />,
  },
  {
    title: "Chat automation flows",
    description:
      "Trigger-based: new lead → book a call → send calendar link → confirm. No-code builder, deploys in minutes.",
    icon: <Zap className="h-5 w-5" />,
  },
  {
    title: "Visual pipeline",
    description:
      "Kanban board for your entire customer base. Every conversation lands as a card — New Leads → In Progress → Closed.",
    icon: <BarChart3 className="h-5 w-5" />,
  },
  {
    title: "BYOK model",
    description:
      "Bring your own WhatsApp API key. Pay Meta directly — we never mark it up. Full transparency, no surprises.",
    icon: <Shield className="h-5 w-5" />,
  },
];

const STEPS = [
  {
    step: "1",
    title: "Sign up for free",
    description: "Create your account. No credit card required.",
  },
  {
    step: "2",
    title: "Connect WhatsApp",
    description: "Bring your own WhatsApp Business API key.",
  },
  {
    step: "3",
    title: "Start conversations",
    description: "Add contacts, send broadcasts, automate replies.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <img
              src="/wazdeallogo.png"
              alt="WazDeal"
              className="h-8 w-8 object-contain"
            />
            <span className="text-sm font-semibold text-foreground">
              WazDeal
            </span>
          </div>
          <nav className="hidden items-center gap-6 md:flex">
            <a
              href="#features"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              How it works
            </a>
            <a
              href="#pricing"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Start free trial</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <img
            src="/wazdeallogo.png"
            alt="WazDeal"
            className="mx-auto mb-6 h-16 w-16 object-contain"
          />
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            WhatsApp CRM for growing businesses
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Shared inbox, broadcasts, AI-powered replies, and automation — all
            built for WhatsApp. Bring your own API key, pay Meta directly.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/signup">
                Start 14-day trial <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#pricing">View pricing</Link>
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            14-day free trial · No credit card · Cancel anytime
          </p>
        </div>
      </section>

      {/* Social Proof */}
      <section className="border-y border-border bg-muted/30 px-4 py-8">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-8 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span>Live in 24 hours</span>
          </div>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <span>Official Meta Business Partner</span>
          </div>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            <span>BYOK — pay Meta directly</span>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-2xl font-bold text-foreground">
            How it works
          </h2>
          <p className="mt-2 text-center text-muted-foreground">
            Three simple steps to get started
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.step}
                className="rounded-lg border border-border bg-card p-6 text-center"
              >
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  {step.step}
                </div>
                <h3 className="font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="border-t border-border bg-muted/30 px-4 py-16"
      >
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-2xl font-bold text-foreground">
            Everything you need to manage WhatsApp
          </h2>
          <p className="mt-2 text-center text-muted-foreground">
            One platform. No glue code.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-lg border border-border bg-card p-6"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {feature.icon}
                </div>
                <h3 className="font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-2xl font-bold text-foreground">
            Simple, transparent pricing
          </h2>
          <p className="mt-2 text-center text-muted-foreground">
            14-day free trial on all plans. No credit card required.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`relative rounded-lg border bg-card p-6 ${
                  plan.popular
                    ? "border-primary ring-1 ring-primary"
                    : "border-border"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-medium text-primary-foreground">
                    Popular
                  </span>
                )}
                <div className="flex items-center gap-2 text-foreground">
                  {plan.icon}
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.description}
                </p>
                <div className="mt-4">
                  <span className="text-3xl font-bold text-foreground">
                    ${plan.price}
                  </span>
                  <span className="text-muted-foreground">/mo</span>
                  <p className="text-xs text-muted-foreground">
                    ${plan.yearly}/year (save 17%)
                  </p>
                </div>
                <ul className="mt-6 space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2 text-sm text-foreground"
                    >
                      <Check className="h-4 w-4 text-green-400" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-6 w-full"
                  variant={plan.popular ? "default" : "outline"}
                  asChild
                >
                  <Link href="/signup">{plan.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            You pay Meta directly for WhatsApp messaging — we never mark it up.
            Your subscription covers the CRM platform only.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-muted/30 px-4 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold text-foreground">
            Ready to get started?
          </h2>
          <p className="mt-2 text-muted-foreground">
            Start your 14-day free trial today. No credit card required. Cancel
            anytime.
          </p>
          <Button size="lg" className="mt-6" asChild>
            <Link href="/signup">
              Start free trial <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-4 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
              <img
                src="/wazdeallogo.png"
                alt="WazDeal"
                className="h-6 w-6 object-contain"
              />
              <span className="text-sm font-semibold text-foreground">
                WazDeal
              </span>
            </div>
            <div className="flex gap-6 text-sm text-muted-foreground">
              <a href="#features" className="hover:text-foreground">
                Features
              </a>
              <a href="#pricing" className="hover:text-foreground">
                Pricing
              </a>
              <Link href="/login" className="hover:text-foreground">
                Sign in
              </Link>
            </div>
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} WazDeal. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
