import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  CircleGauge,
  ClipboardCheck,
  Clock3,
  FileText,
  HeartHandshake,
  House,
  Library,
  ListTodo,
  MessageSquareText,
  RefreshCw,
  Settings,
  Sparkles,
  Target,
  UserRound,
  UsersRound,
  BriefcaseBusiness,
  Activity,
  NotebookPen,
  BarChart3,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

export const navigation: NavSection[] = [
  {
    items: [
      { label: "Inicio", to: "/", icon: House },
      { label: "Mi día", to: "/mi-dia", icon: CircleGauge },
      { label: "Pendientes", to: "/pendientes", icon: ListTodo },
      { label: "Calendario", to: "/calendario", icon: CalendarDays },
    ],
  },
  {
    label: "Servicio",
    items: [
      { label: "Reuniones", to: "/reuniones", icon: UsersRound },
      { label: "Asistencia", to: "/asistencia", icon: UsersRound },
      { label: "Actas", to: "/actas", icon: FileText },
      { label: "Acuerdos", to: "/acuerdos", icon: ClipboardCheck },
      { label: "Tareas", to: "/tareas", icon: CheckSquare },
      { label: "Actividades", to: "/actividades", icon: Activity },
      { label: "Llamamientos", to: "/llamamientos", icon: BookOpen },
      { label: "Comunicaciones", to: "/comunicaciones", icon: MessageSquareText },
    ],
  },
  {
    label: "Vida personal",
    items: [
      { label: "Familia", to: "/familia", icon: HeartHandshake },
      { label: "Trabajo", to: "/trabajo", icon: BriefcaseBusiness },
      { label: "Metas", to: "/metas", icon: Target },
      { label: "Hábitos", to: "/habitos", icon: Clock3 },
      { label: "Diario", to: "/diario", icon: NotebookPen },
      { label: "Escrituras", to: "/escrituras", icon: BookOpen },
    ],
  },
  {
    label: "Herramientas",
    items: [
      { label: "Biblioteca", to: "/biblioteca", icon: Library },
      { label: "Informes", to: "/informes", icon: BarChart3 },
      { label: "Asistente", to: "/asistente", icon: Sparkles },
    ],
  },
  {
    label: "Sistema",
    items: [
      { label: "Configuración", to: "/configuracion", icon: Settings },
      { label: "Perfil", to: "/profile", icon: UserRound },
      { label: "Sincronización", to: "/sincronizacion", icon: RefreshCw },
    ],
  },
  {
    label: "Administración",
    items: [{ label: "Plataforma", to: "/administracion", icon: ShieldCheck }],
  },
];

export const searchableRoutes = navigation
  .flatMap((section) => section.items)
  .filter(
    (item, index, items) => items.findIndex((candidate) => candidate.to === item.to) === index,
  );
