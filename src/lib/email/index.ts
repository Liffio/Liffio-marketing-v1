import nodemailer from 'nodemailer'
import { siteConfig } from '@/config/site.config'
import { getWelcomeEmailHtml, getWelcomeEmailText, getWelcomeEmailSubject } from './templates/welcome'
import {
  getPreRegistrationAlertHtml,
  getPreRegistrationAlertSubject,
  getPreRegistrationAlertText,
} from './templates/internal-notifications'
import { getHelpContactHtml, getHelpContactSubject, getHelpContactText } from './templates/help-contact'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

function getSmtpFromAddress(): string | undefined {
  const v = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim()
  return v || undefined
}

function getAdminNotificationRecipients(): string {
  const raw = process.env.SMTP_ADMIN_TO?.trim()
  if (raw) return raw
  return 'liffiocore@gmail.com'
}

function safeField(v: unknown): string | number | undefined {
  return typeof v === 'string' || typeof v === 'number' ? v : undefined
}

/**
 * Logs a failed send without the error object, its message or the server
 * reply, which can echo addresses. Only nodemailer's code, the SMTP reply
 * code and the SMTP command that failed are kept.
 */
function logSendFailure(what: string, error: unknown) {
  const e = (typeof error === 'object' && error !== null ? error : {}) as Record<string, unknown>
  console.error(
    `[email] ${what} failed code=${safeField(e.code) ?? '-'} responseCode=${safeField(e.responseCode) ?? '-'} command=${safeField(e.command) ?? '-'}`,
  )
}

export type OfferTier = 'tier1' | 'tier2' | 'tier3'

export function getOfferTier(spotNumber: number): OfferTier {
  const { offers } = siteConfig
  if (spotNumber <= offers.tier1.maxSpots) return 'tier1'
  if (spotNumber <= offers.tier2.maxSpots) return 'tier2'
  return 'tier3'
}

export function getOfferDetails(tier: OfferTier) {
  return siteConfig.offers[tier]
}

interface SendWelcomeEmailParams {
  name: string
  email: string
  discountCode: string | null
  spotNumber: number
  tier: OfferTier
}

export async function sendWelcomeEmail({ name, email, discountCode, spotNumber, tier }: SendWelcomeEmailParams) {
  const { brand } = siteConfig
  const offer = getOfferDetails(tier)
  const hasDiscount = tier !== 'tier3' && discountCode !== null

  const emailData = { name, spotNumber, discountCode, discount: offer.discount, hasDiscount }

  try {
    await transporter.sendMail({
      from: `"${brand.name}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: email,
      subject: getWelcomeEmailSubject(emailData),
      text: getWelcomeEmailText(emailData),
      html: getWelcomeEmailHtml(emailData),
    })
    return { success: true }
  } catch (error) {
    logSendFailure('welcome email', error)
    return { success: false, error }
  }
}

interface SendPreRegistrationAlertParams {
  name: string
  email: string
  spotNumber: number
  tier: OfferTier
}

export async function sendPreRegistrationAlert(params: SendPreRegistrationAlertParams) {
  const { brand } = siteConfig
  const fromAddr = getSmtpFromAddress()
  const toAddr = getAdminNotificationRecipients()

  if (!fromAddr) return { success: false }

  try {
    await transporter.sendMail({
      from: `"${brand.name} Notifications" <${fromAddr}>`,
      to: toAddr,
      replyTo: params.email,
      subject: getPreRegistrationAlertSubject(params),
      text: getPreRegistrationAlertText(params),
      html: getPreRegistrationAlertHtml(params),
    })
    return { success: true }
  } catch (error) {
    logSendFailure('preregistration alert', error)
    return { success: false, error }
  }
}

interface SendHelpContactMessageParams {
  name: string
  email: string
  subject: string
  message: string
}

export async function sendHelpContactMessage(params: SendHelpContactMessageParams) {
  const { brand } = siteConfig
  const fromAddr = getSmtpFromAddress()
  const toAddr = getAdminNotificationRecipients()

  if (!fromAddr) return { success: false }

  try {
    await transporter.sendMail({
      from: `"${brand.name} Help Center" <${fromAddr}>`,
      to: toAddr,
      replyTo: params.email,
      subject: getHelpContactSubject(params),
      text: getHelpContactText(params),
      html: getHelpContactHtml(params),
    })
    return { success: true }
  } catch (error) {
    logSendFailure('help contact message', error)
    return { success: false, error }
  }
}
