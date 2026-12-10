"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, ArrowLeft, Download, Loader2, RotateCcw, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ToastContainer, useToast } from "@/components/ui/toast"
import { projectWeightsService } from "@/lib/api"
import { usePermissions } from "@/lib/hooks"
import { validateSpreadsheetFile } from "@/lib/utils/sanitize"
import type { ProjectWeights, TotalsImportError } from "@/lib/types"

interface WeightsSetupProps {
  projectId: string
  projectName: string
  onBack?: () => void
}

/** Clave de una fila en edición: la actividad sola, o la sub-actividad. */
const categoryKey = (category: string) => `c|${category}`
const itemKey = (category: string, sub: string, component: string) =>
  `i|${category}|${sub}|${component}`

/** Hasta dos decimales, con coma. */
const formatPercent = (value: number) =>
  value.toLocaleString("es-AR", { maximumFractionDigits: 2 })

/**
 * Ponderación de actividades de un proyecto BESS.
 *
 * En dos niveles, como la planilla de obra: cuánto pesa cada actividad en el
 * proyecto y cuánto pesa cada sub-actividad dentro de su actividad. El backend
 * normaliza las sumas, así que no tienen que dar exactamente 100; igual se
 * muestra el total para que se lea sin hacer cuentas.
 *
 * Solo BESS: en Solar la ponderación es fija (la del documento del cliente).
 */
export function WeightsSetup({ projectId, projectName, onBack }: WeightsSetupProps) {
  const [weights, setWeights] = useState<ProjectWeights | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [importErrors, setImportErrors] = useState<TotalsImportError[]>([])
  const [confirmReset, setConfirmReset] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { can } = usePermissions()
  const canWrite = can("totales", "update")
  const { toasts, success, error: showError, removeToast } = useToast()

  const load = async () => {
    setIsLoading(true)
    try {
      setWeights(await projectWeightsService.get(projectId))
      setDrafts({})
    } catch (err: any) {
      showError("Error", err?.message ?? "No se pudo cargar la ponderación")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  /** Valor visible de un campo: lo editado si hay, si no lo guardado. */
  const valueOf = (key: string, saved: number) =>
    drafts[key] ?? String(Math.round(saved * 100) / 100)

  const numberOf = (key: string, saved: number) => {
    const parsed = Number((drafts[key] ?? String(saved)).replace(",", "."))
    return Number.isFinite(parsed) ? parsed : NaN
  }

  const categories = useMemo(() => weights?.categories ?? [], [weights])

  const categoryTotal = categories.reduce(
    (sum, cat) => sum + (numberOf(categoryKey(cat.category), cat.weight) || 0),
    0,
  )

  const invalidKeys = useMemo(() => {
    const invalid = new Set<string>()
    for (const [key, raw] of Object.entries(drafts)) {
      const value = Number(raw.replace(",", "."))
      if (raw.trim() === "" || !Number.isFinite(value) || value < 0 || value > 100) {
        invalid.add(key)
      }
    }
    return invalid
  }, [drafts])

  const hasChanges = Object.keys(drafts).length > 0

  const handleSave = async () => {
    if (!weights) return
    if (invalidKeys.size > 0) {
      showError("Valores inválidos", "Cada ponderación tiene que ser un número entre 0 y 100.")
      return
    }
    setIsSaving(true)
    try {
      const updated = await projectWeightsService.save(projectId, {
        categories: categories.map((cat) => ({
          category: cat.category,
          weight: numberOf(categoryKey(cat.category), cat.weight),
        })),
        items: categories.flatMap((cat) =>
          cat.items.map((item) => ({
            category: item.category,
            subActivity: item.subActivity,
            component: item.component,
            weight: numberOf(itemKey(item.category, item.subActivity, item.component), item.weight),
          })),
        ),
      })
      setWeights(updated)
      setDrafts({})
      success("Ponderación guardada", "El avance del proyecto se recalculó con los nuevos pesos")
    } catch (err: any) {
      // El cliente deja el mensaje en `message` y la lista en `details`
      const first = err?.details?.[0]?.message
      showError("No se pudo guardar", first ? `${err.message} ${first}` : err?.message ?? "Revisá los valores")
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = async () => {
    setIsSaving(true)
    try {
      setWeights(await projectWeightsService.reset(projectId))
      setDrafts({})
      success("Ponderación restablecida", "El proyecto volvió a la ponderación base")
    } catch (err: any) {
      showError("Error", err?.message ?? "No se pudo restablecer")
    } finally {
      setIsSaving(false)
    }
  }

  const handleFilePicked = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const validation = validateSpreadsheetFile(file)
    if (!validation.valid) {
      showError("Archivo inválido", validation.error ?? "Revisá el archivo")
      return
    }
    setImportErrors([])
    setIsSaving(true)
    try {
      await projectWeightsService.importTemplate(projectId, file)
      await load()
      success("Ponderación importada", "El avance del proyecto se recalculó con los nuevos pesos")
    } catch (err: any) {
      const rows: TotalsImportError[] = (err?.details ?? []).filter((e: any) => e?.row)
      setImportErrors(rows)
      const first = rows.length ? "" : err?.details?.[0]?.message
      showError("No se pudo importar", first ? `${err.message} ${first}` : err?.message ?? "Revisá el archivo")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="container px-4 md:px-6 py-12 flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Cargando ponderación...</p>
      </div>
    )
  }

  return (
    <>
      <ToastContainer toasts={toasts} onClose={removeToast} />

      <Dialog
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false)
          void handleReset()
        }}
        title="Volver a la ponderación base"
        message="Se descarta la ponderación de este proyecto y se usa la base. El avance y la Curva S se recalculan. ¿Continuar?"
        confirmText="Restablecer"
        cancelText="Cancelar"
      />

      <div className="container px-4 md:px-6 py-6 md:py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            {onBack && (
              <button onClick={onBack} className="p-2 hover:bg-muted rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div>
              <h2 className="text-lg md:text-xl font-bold text-foreground">
                Ponderación - {projectName}
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {weights?.isDefault
                  ? "Usa la ponderación base de proyectos BESS. "
                  : "Ponderación propia del proyecto. "}
                Cambiarla recalcula el avance y la Curva S de todo el proyecto, también hacia atrás.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => void projectWeightsService.downloadTemplate(projectId)}
              className="text-sm"
            >
              <Download className="w-4 h-4 mr-2" />
              Descargar plantilla
            </Button>
            {canWrite && (
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm"
              >
                {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                Subir plantilla
              </Button>
            )}
            {canWrite && !weights?.isDefault && (
              <Button variant="outline" onClick={() => setConfirmReset(true)} disabled={isSaving} className="text-sm">
                <RotateCcw className="w-4 h-4 mr-2" />
                Volver a la base
              </Button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => void handleFilePicked(e)}
              className="hidden"
            />
          </div>
        </div>

        {importErrors.length > 0 && (
          <Card className="p-4 md:p-6 border-destructive/40 bg-destructive/5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <h3 className="text-sm font-semibold text-foreground">
                Filas a corregir ({importErrors.length})
              </h3>
            </div>
            <ul className="text-xs space-y-1">
              {importErrors.map((rowError, index) => (
                <li key={index}>
                  <span className="font-medium">Fila {rowError.row}</span>: {rowError.message}
                  {rowError.value ? <span className="text-muted-foreground"> ({rowError.value})</span> : null}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="p-4 md:p-6 bg-card border-border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-foreground">Peso de cada actividad en el proyecto</h3>
            <span
              className={`text-xs font-medium ${
                Math.abs(categoryTotal - 100) < 0.05 ? "text-muted-foreground" : "text-amber-600"
              }`}
            >
              Suma: {formatPercent(categoryTotal)}%
              {Math.abs(categoryTotal - 100) >= 0.05 && " (se normaliza a 100 al guardar)"}
            </span>
          </div>

          <div className="space-y-6">
            {categories.map((cat) => {
              const cKey = categoryKey(cat.category)
              const itemsTotal = cat.items.reduce(
                (sum, item) =>
                  sum + (numberOf(itemKey(item.category, item.subActivity, item.component), item.weight) || 0),
                0,
              )
              return (
                <div key={cat.category} className="border-t border-border pt-4 first:border-t-0 first:pt-0">
                  <div className="flex items-center justify-between gap-4 mb-2">
                    <span className="text-sm font-semibold text-foreground">{cat.label}</span>
                    <div className="flex items-center gap-2 w-36">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        inputMode="decimal"
                        disabled={!canWrite || isSaving}
                        value={valueOf(cKey, cat.weight)}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [cKey]: e.target.value }))}
                        aria-label={`Peso de ${cat.label} en el proyecto`}
                        aria-invalid={invalidKeys.has(cKey)}
                        className={`bg-input text-foreground text-sm h-9 no-arrows text-right ${
                          invalidKeys.has(cKey) ? "border-destructive" : "border-border"
                        }`}
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                          <th className="py-1.5 pr-4">Sub-actividad</th>
                          <th className="py-1.5 pr-4 w-16">Unidad</th>
                          <th className="py-1.5 pr-4 w-36">% en la actividad</th>
                          <th className="py-1.5 w-28 text-right">% del proyecto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cat.items.map((item) => {
                          const key = itemKey(item.category, item.subActivity, item.component)
                          return (
                            <tr key={key} className="border-t border-border">
                              <td className="py-1.5 pr-4">
                                {item.subActivity}
                                {item.component && (
                                  <span className="text-muted-foreground"> — {item.component}</span>
                                )}
                              </td>
                              <td className="py-1.5 pr-4 text-muted-foreground">{item.unit}</td>
                              <td className="py-1.5 pr-4">
                                <Input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="any"
                                  inputMode="decimal"
                                  disabled={!canWrite || isSaving}
                                  value={valueOf(key, item.weight)}
                                  onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                                  aria-label={`Peso de ${item.label} dentro de ${cat.label}`}
                                  aria-invalid={invalidKeys.has(key)}
                                  className={`bg-input text-foreground text-sm h-8 no-arrows text-right ${
                                    invalidKeys.has(key) ? "border-destructive" : "border-border"
                                  }`}
                                />
                              </td>
                              <td className="py-1.5 text-right text-muted-foreground">
                                {hasChanges ? "—" : `${formatPercent(item.globalWeight)}%`}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p
                    className={`text-[11px] mt-1 ${
                      Math.abs(itemsTotal - 100) < 0.05 ? "text-muted-foreground" : "text-amber-600"
                    }`}
                  >
                    Suma dentro de la actividad: {formatPercent(itemsTotal)}%
                  </p>
                </div>
              )
            })}
          </div>
        </Card>

        {canWrite && (
          <div className="sticky bottom-0 z-10 -mx-4 md:mx-0 px-4 md:px-0 py-3 bg-background/95 backdrop-blur flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
            {hasChanges && (
              <p className="text-xs text-muted-foreground sm:mr-auto">
                {Object.keys(drafts).length} cambio(s) sin guardar
              </p>
            )}
            <Button variant="outline" onClick={() => setDrafts({})} disabled={!hasChanges || isSaving} className="text-sm">
              Descartar cambios
            </Button>
            <Button
              onClick={() => void handleSave()}
              disabled={!hasChanges || isSaving}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm"
            >
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Guardar ponderación
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
