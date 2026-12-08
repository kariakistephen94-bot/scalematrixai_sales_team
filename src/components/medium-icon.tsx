import { AtSign, Camera, Facebook, Linkedin, Mail, Music2, Twitter } from "lucide-react"

const ICONS = { instagram: Camera, x: Twitter, linkedin: Linkedin, tiktok: Music2, facebook: Facebook, gmail: Mail }

export function MediumIcon({ medium, className }: { medium: string; className?: string }) {
  const I = ICONS[medium as keyof typeof ICONS] ?? AtSign
  return <I className={className} aria-hidden />
}
