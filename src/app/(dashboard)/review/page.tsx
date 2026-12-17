import type { Metadata } from "next"
import Link from "next/link"

import { GenerateReviewAudio } from "@/components/generate-review-audio"
import { LoadError } from "@/components/load-error"
import { ReviewRow } from "@/components/review-row"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiPublicUrl, fetchReviewQueue, type ReviewScope } from "@/lib/api"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Revisión · Parleo Admin" }

// What gets reviewed before users start a language (docs/11 §3.3)
const SCOPES: Record<string, ReviewScope> = {
  he: { language: "he", journey: "family_and_friends", top: 100, journeyCount: 100 },
}
const LANGUAGE_NAMES: Record<string, string> = { he: "hebreo", pt: "portugués" }

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? ""
}

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  const params = await searchParams
  const language = first(params.language) || "he"
  const show = first(params.show) === "all" ? "all" : "pending"
  const scope = SCOPES[language] ?? { language, top: 50, journeyCount: 0 }

  let queue
  try {
    queue = await fetchReviewQueue(scope)
  } catch (error) {
    return <LoadError title="No se ha podido cargar la revisión" error={error} />
  }

  const missingAudio = queue.items.filter((item) => !item.audio_url || !item.gloss_audio_url).length
  const items = show === "all" ? queue.items : queue.items.filter((item) => !item.reviewed_at)
  const percent = queue.total ? Math.round((queue.reviewed / queue.total) * 100) : 0
  const tab = (value: "pending" | "all", label: string) => (
    <Link
      href={`/review?language=${language}${value === "all" ? "&show=all" : ""}`}
      aria-current={show === value ? "page" : undefined}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm",
        show === value ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground"
      )}>
      {label}
    </Link>
  )

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Revisión de {LANGUAGE_NAMES[language] ?? language}: {queue.reviewed} de {queue.total}
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Las {scope.top} palabras más frecuentes
          {scope.journey ? ` y las ${scope.journeyCount} primeras del journey ${scope.journey}` : ""}, en el orden en que
          la app las presenta. Escucha cada una y comprueba que la pronunciación escrita coincide con el audio. Si no,
          corrige la pronunciación con el lápiz; si es la voz la que se equivoca, dale otro texto (por ejemplo con
          vocales: סֵפֶר) y se vuelve a generar.
        </p>
        <div className="h-2 w-full max-w-xl overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full bg-emerald-600" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {queue.voice_id ? (
        <GenerateReviewAudio scope={scope} missing={missingAudio} />
      ) : (
        <Card className="max-w-2xl border-destructive">
          <CardContent className="text-sm">
            No hay voz configurada para «{language}» en la API (<code>ELEVENLABS_VOICES</code>): no se pueden generar
            los audios.
          </CardContent>
        </Card>
      )}

      <nav className="flex gap-1">
        {tab("pending", `Pendientes (${queue.total - queue.reviewed})`)}
        {tab("all", `Todas (${queue.total})`)}
      </nav>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {show === "pending" ? "No queda ninguna por revisar." : "No hay palabras que revisar."}
        </p>
      ) : (
        <Card>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Orden</TableHead>
                  <TableHead>Palabra</TableHead>
                  <TableHead>Pronunciación</TableHead>
                  <TableHead>Audio</TableHead>
                  <TableHead className="text-right">Revisión</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <ReviewRow
                    key={item.item_id}
                    item={item}
                    audioSrc={item.audio_url ? apiPublicUrl(item.audio_url) : null}
                    glossAudioSrc={item.gloss_audio_url ? apiPublicUrl(item.gloss_audio_url) : null}
                    canGenerate={Boolean(queue.voice_id)}
                  />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
