import {
  Baby, BadgeCheck, Bell, Bike, BookOpen, Bot, Brush, BriefcaseBusiness, Cake, Calendar, Camera, Car, CircleDot,
  CircleHelp, ClipboardList, Coffee, CreditCard, Crown, Dumbbell, FileText, Flame, Flower2, Gamepad2, Gem, Gift,
  GitBranch, GraduationCap, HandHeart, Headphones, Headset, Heart, House, Image, Leaf, Lightbulb, Link, Mail,
  MapPin, Megaphone, MessageCircle, MessageSquareText, Mic, Moon, Music, Package, Palette, PawPrint, Percent,
  Phone, Pizza, Plane, Rocket, Scissors, Send, Shirt, ShoppingBag, Smile, Sparkles, Split, Star, Stethoscope,
  Store, Sun, Tag, Target, Ticket, Trophy, UserPlus, Users, Utensils, Video, Wallet, Webhook, Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Lucide names to `lucide-react` components: the 62 a template icon may use (`lucide:<name>`, the
 * API's `TEMPLATE_LUCIDE_ICONS`) plus the step and slot icons. An unknown name gets a neutral icon,
 * so a newer list on the API never breaks a page.
 */
const ICONS: Record<string, LucideIcon> = {
  gift: Gift, "shopping-bag": ShoppingBag, dumbbell: Dumbbell, "book-open": BookOpen, "graduation-cap": GraduationCap,
  calendar: Calendar, camera: Camera, heart: Heart, star: Star, sparkles: Sparkles, rocket: Rocket, zap: Zap,
  coffee: Coffee, utensils: Utensils, music: Music, mic: Mic, video: Video, palette: Palette, scissors: Scissors,
  shirt: Shirt, house: House, "map-pin": MapPin, plane: Plane, "briefcase-business": BriefcaseBusiness,
  megaphone: Megaphone, mail: Mail, phone: Phone, link: Link, "file-text": FileText, ticket: Ticket, tag: Tag,
  percent: Percent, wallet: Wallet, "credit-card": CreditCard, trophy: Trophy, crown: Crown, flame: Flame, leaf: Leaf,
  sun: Sun, moon: Moon, baby: Baby, "paw-print": PawPrint, car: Car, bike: Bike, stethoscope: Stethoscope,
  smile: Smile, "message-circle": MessageCircle, bot: Bot, users: Users, gem: Gem, "flower-2": Flower2, cake: Cake,
  pizza: Pizza, brush: Brush, lightbulb: Lightbulb, target: Target, headphones: Headphones, "gamepad-2": Gamepad2,
  store: Store, package: Package, "hand-heart": HandHeart, "badge-check": BadgeCheck,
  // steps and slots
  "message-square-text": MessageSquareText, "circle-help": CircleHelp, "user-plus": UserPlus, headset: Headset,
  "clipboard-list": ClipboardList, webhook: Webhook, bell: Bell, "git-branch": GitBranch, split: Split,
  "circle-dot": CircleDot, image: Image, send: Send,
};

export const lucideIcon = (name: string): LucideIcon => ICONS[name] ?? Package;
