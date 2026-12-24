import {
  AlertTriangle,
  BookOpen,
  Brain,
  Compass,
  Cpu,
  FolderGit2,
  Home,
  Mail,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react"

import { PdfIcon } from "@/components/icons"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { trackEvent } from "@/lib/analytics"
import { WEB_LLM_MODELS, type EngineLoadState } from "@/lib/mate-ai"
import { RESUME_FILES } from "@/lib/portfolio-data"

import type {
  AiEngineMode,
  DeviceAiCapabilities,
  ReasoningEffort,
  WebLlmModelOptionId,
} from "@/lib/schemas"
import type { StudioSceneMode } from "@/lib/studio-context"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSendPrompt: (prompt: string) => void
  onResetChat: () => void
  onFocusInput: () => void
  engineMode: AiEngineMode
  onSelectEngineMode: (mode: AiEngineMode) => void
  webLlmModel: WebLlmModelOptionId
  webLlmModels: Record<WebLlmModelOptionId, EngineLoadState>
  onSelectWebLlmModel: (model: WebLlmModelOptionId) => void
  reasoningEffort: ReasoningEffort
  onToggleReasoning: () => void
  supportsReasoning: boolean
  capabilities?: DeviceAiCapabilities
  currentRoute: StudioSceneMode
  onNavigate: (
    to: "/" | "/projects" | "/blog" | "/dotfiles" | "/contact",
  ) => void
  onNavigatePath: (path: string) => void
  onTriggerRandomMateState: () => void
  snowEnabled: boolean
  onOpenSnowPreference: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
  onSendPrompt,
  onResetChat,
  onFocusInput,
  engineMode,
  onSelectEngineMode,
  webLlmModel,
  webLlmModels,
  onSelectWebLlmModel,
  reasoningEffort,
  onToggleReasoning,
  supportsReasoning,
  capabilities,
  currentRoute,
  onNavigate,
  onNavigatePath,
  onTriggerRandomMateState,
  snowEnabled,
  onOpenSnowPreference,
}: CommandPaletteProps) {
  const runAndClose = (action: string, fn: () => void) => {
    trackEvent("command_palette_action", {
      action,
      route: currentRoute,
    })
    onOpenChange(false)
    fn()
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Comandos del Estudio"
      description="Navegá por el portfolio, consultá al Mate de Josu o configurá la IA embebida."
      className="surface-glass max-w-135 rounded-2xl! border-white/12 bg-[rgba(16,18,22,0.88)]! shadow-2xl"
    >
      <Command className="bg-transparent! p-1.5 text-foreground">
        <CommandInput
          placeholder="Buscar comando o preguntarle al Mate de Josu..."
          className="text-foreground placeholder:text-text-tertiary"
        />
        <CommandList className="mt-1">
          <CommandEmpty className="text-text-secondary">
            No se encontraron comandos.
          </CommandEmpty>

          <CommandGroup heading="Navegación">
            <CommandItem
              onSelect={() =>
                runAndClose("navigate_home", () => onNavigate("/"))
              }
            >
              <Home className="text-text-secondary" />
              <span>Inicio · El Mate de Josu</span>
              {currentRoute === "home" ? (
                <CommandShortcut>Actual</CommandShortcut>
              ) : null}
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("navigate_projects", () => onNavigate("/projects"))
              }
            >
              <FolderGit2 className="text-text-secondary" />
              <span>Proyectos · Carrusel de repositorios</span>
              {currentRoute === "projects" ? (
                <CommandShortcut>Actual</CommandShortcut>
              ) : null}
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("navigate_blog", () => onNavigate("/blog"))
              }
            >
              <BookOpen className="text-text-secondary" />
              <span>Blog · Notas y artículos técnicos</span>
              {currentRoute === "blog" ? (
                <CommandShortcut>Actual</CommandShortcut>
              ) : null}
            </CommandItem>
            <CommandItem
              keywords={[
                "dotfiles",
                "entorno",
                "setup",
                "vscode",
                "settings",
                "agents",
                "config",
              ]}
              onSelect={() =>
                runAndClose("navigate_dotfiles", () => onNavigate("/dotfiles"))
              }
            >
              <SlidersHorizontal className="text-text-secondary" />
              <span>Dotfiles · VS Code, AGENTS.md y configuración</span>
              {currentRoute === "dotfiles" ? (
                <CommandShortcut>Actual</CommandShortcut>
              ) : null}
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("navigate_contact", () => onNavigate("/contact"))
              }
            >
              <Mail className="text-text-secondary" />
              <span>Contacto · ¿Hablamos?</span>
              {currentRoute === "contact" ? (
                <CommandShortcut>Actual</CommandShortcut>
              ) : null}
            </CommandItem>
          </CommandGroup>

          <CommandSeparator className="bg-white/8" />

          <CommandGroup heading="Explorar con el Mate de Josu">
            <CommandItem
              onSelect={() =>
                runAndClose("prompt_studio_tour", () =>
                  onSendPrompt(
                    "Iniciá un tour rápido por este estudio y contame qué construye Josu.",
                  ),
                )
              }
            >
              <Sparkles className="text-text-secondary" />
              <span>Iniciar tour del estudio</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("prompt_robotscript", () =>
                  onSendPrompt("¿Qué es RobotScript y cómo funciona?"),
                )
              }
            >
              <Terminal className="text-text-secondary" />
              <span>¿Qué es RobotScript?</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("explore_repositories", () =>
                  onNavigate("/projects"),
                )
              }
            >
              <FolderGit2 className="text-text-secondary" />
              <span>Explorar repositorios</span>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("explore_contact", () => onNavigate("/contact"))
              }
            >
              <Mail className="text-text-secondary" />
              <span>Ir a Contacto · Colaboraciones & Open Source</span>
            </CommandItem>
          </CommandGroup>

          <CommandSeparator className="bg-white/8" />

          <CommandGroup heading="IA Embebida en Dispositivo">
            {WEB_LLM_MODELS.map((model) => {
              const modelState = webLlmModels[model.id]
              const isSelectedAndReady =
                engineMode === "web-llm" &&
                webLlmModel === model.id &&
                modelState.status === "ready"
              return (
                <CommandItem
                  key={model.id}
                  onSelect={() =>
                    runAndClose(`select_webllm_${model.id}`, () =>
                      onSelectWebLlmModel(model.id),
                    )
                  }
                  disabled={!capabilities?.webGpuSupported}
                >
                  <Cpu className="text-text-secondary" />
                  <span>
                    {modelState.status === "ready"
                      ? `Usar ${model.label} (WebGPU listo)`
                      : modelState.status === "downloading"
                        ? `${modelState.phase === "loading" ? "Cargando" : "Descargando"} ${model.shortLabel} (${Math.round(modelState.progress * 100)}%)...`
                        : capabilities?.webGpuSupported
                          ? `Activar ${model.label} (${model.summary})`
                          : `${model.label} no disponible (sin WebGPU)`}
                  </span>
                  {isSelectedAndReady ? (
                    <CommandShortcut>Activo</CommandShortcut>
                  ) : null}
                </CommandItem>
              )
            })}

            <CommandItem
              onSelect={() =>
                runAndClose("select_engine_auto", () =>
                  onSelectEngineMode("auto"),
                )
              }
            >
              <Zap className="text-text-secondary" />
              <span>
                Modo automático (Prompt API:{" "}
                {capabilities?.promptApiAvailability ?? "detectando"})
              </span>
              {engineMode === "auto" ? (
                <CommandShortcut>Activo</CommandShortcut>
              ) : null}
            </CommandItem>

            {supportsReasoning ? (
              <CommandItem
                onSelect={() =>
                  runAndClose("toggle_reasoning", onToggleReasoning)
                }
              >
                <Brain className="text-text-secondary" />
                <span>
                  {reasoningEffort !== "off"
                    ? "Desactivar razonamiento del modelo"
                    : "Activar razonamiento del modelo"}
                </span>
                <CommandShortcut>
                  {reasoningEffort === "off"
                    ? "OFF"
                    : reasoningEffort === "low"
                      ? "Bajo"
                      : reasoningEffort === "high"
                        ? "Alto"
                        : "Medio"}
                </CommandShortcut>
              </CommandItem>
            ) : null}
          </CommandGroup>

          <CommandSeparator className="bg-white/8" />

          <CommandGroup heading="Acciones">
            <CommandItem
              onSelect={() => runAndClose("focus_input", onFocusInput)}
            >
              <Terminal className="text-text-secondary" />
              <span>Enfocar barra de prompt</span>
              <CommandShortcut>/</CommandShortcut>
            </CommandItem>
            <CommandItem
              onSelect={() => runAndClose("reset_chat", onResetChat)}
            >
              <RotateCcw className="text-text-secondary" />
              <span>Reiniciar conversación</span>
            </CommandItem>
            <CommandItem
              keywords={[
                "nieve",
                "snow",
                "clima",
                "weather",
                "efecto",
                "effect",
                "preferencia",
                "preference",
              ]}
              onSelect={() =>
                runAndClose("open_snow_preference", onOpenSnowPreference)
              }
            >
              <Snowflake className="text-text-secondary" />
              <span>Preferencia del efecto de nieve</span>
              <CommandShortcut>{snowEnabled ? "ON" : "OFF"}</CommandShortcut>
            </CommandItem>
            {RESUME_FILES.map((resume) => (
              <CommandItem
                key={resume.id}
                keywords={[
                  "cv",
                  "curriculum",
                  "resume",
                  "pdf",
                  resume.id,
                  resume.langLabel.toLowerCase(),
                ]}
                onSelect={() =>
                  runAndClose(`open_resume_${resume.id}`, () => {
                    trackEvent("resume_opened", {
                      variant: resume.id,
                      source: "command_palette",
                    })
                    window.open(resume.href, "_blank", "noopener,noreferrer")
                  })
                }
              >
                <PdfIcon className="text-text-secondary" />
                <span>Abrir CV · {resume.langLabel} (PDF)</span>
                <CommandShortcut>{resume.shortLabel}</CommandShortcut>
              </CommandItem>
            ))}
            <CommandItem
              keywords={[
                "random",
                "state",
                "estado",
                "mate",
                "test",
                "demo",
                "mood",
                "ring",
              ]}
              onSelect={() =>
                runAndClose(
                  "trigger_random_mate_state",
                  onTriggerRandomMateState,
                )
              }
            >
              <Shuffle className="text-text-secondary" />
              <span>Probar estado aleatorio del Mate</span>
              <CommandShortcut>Demo</CommandShortcut>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("test_not_found", () =>
                  onNavigatePath("/repositories/featured"),
                )
              }
            >
              <Compass className="text-text-secondary" />
              <span>Probar ruta inválida (/repositories/featured)</span>
              <CommandShortcut>404</CommandShortcut>
            </CommandItem>
            <CommandItem
              onSelect={() =>
                runAndClose("test_server_error", () =>
                  onNavigatePath("/server-error"),
                )
              }
            >
              <AlertTriangle className="text-text-secondary" />
              <span>Probar error de servidor (/server-error)</span>
              <CommandShortcut>500</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
