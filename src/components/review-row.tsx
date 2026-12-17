"use client"

import { useState, useTransition } from "react"
import { Check, RotateCw, Undo2 } from "lucide-react"

import { AudioButton } from "@/components/audio-button"
import { DeleteItemButton } from "@/components/delete-item-button"
import { PhoneticEditor } from "@/components/phonetic-editor"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TableCell, TableRow } from "@/components/ui/table"
import type { AdminReviewItem } from "@/lib/api"
import { makeItemAudio, saveTtsText, setReviewed, type ActionResult } from "@/lib/item-actions"

const GENDER_LABEL: Record<string, string> = { m: "forma masculina", f: "forma femenina" }

/**
 * One word of the review: listen, check the pronunciation, fix it or the text the voice reads,
 * and mark it as right.
 */
export function ReviewRow({
  item,
  audioSrc,
  glossAudioSrc,
  canGenerate,
}: {
  item: AdminReviewItem
  /** Absolute URLs of the word's audio and of its translation (null = not generated) */
  audioSrc: string | null
  glossAudioSrc: string | null
  canGenerate: boolean
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [ttsOpen, setTtsOpen] = useState(Boolean(item.tts_text))
  const [tts, setTts] = useState(item.tts_text ?? "")
  const reviewed = Boolean(item.reviewed_at)

  function act(action: () => Promise<ActionResult>) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.error) setError(result.error)
    })
  }

  return (
    <TableRow className={reviewed ? "bg-emerald-50/60 dark:bg-emerald-950/20" : undefined}>
      <TableCell className="align-top text-xs text-muted-foreground">
        <div className="flex flex-col gap-1">
          {item.journey_position ? <span title="Posición en el journey">J{item.journey_position}</span> : null}
          {item.topword_rank ? <span title="Puesto en las palabras frecuentes">#{item.topword_rank}</span> : null}
        </div>
      </TableCell>
      <TableCell className="align-top">
        <div className="grid gap-1">
          <span lang={item.language} dir="rtl" className="justify-self-start text-xl font-semibold">
            {item.native_script}
          </span>
          <span className="text-sm text-muted-foreground">{item.gloss_es}</span>
          {item.gender ? (
            <Badge variant="outline" className="w-fit">
              {GENDER_LABEL[item.gender] ?? item.gender}
            </Badge>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="align-top">
        <PhoneticEditor itemId={item.item_id} phonetic={item.phonetic_display} />
      </TableCell>
      <TableCell className="align-top">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {audioSrc ? (
              <AudioButton
                src={audioSrc}
                label={item.language.toUpperCase()}
                description={`Escuchar «${item.native_script}»`}
              />
            ) : null}
            {glossAudioSrc ? (
              <AudioButton src={glossAudioSrc} label="ES" description={`Escuchar «${item.gloss_es}» en español`} />
            ) : null}
            {canGenerate ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={pending}
                title={item.audio_url ? "Volver a generar el audio" : "Generar el audio"}
                onClick={() => act(() => makeItemAudio(item.item_id, Boolean(item.audio_url)))}>
                <RotateCw className={pending ? "animate-spin" : undefined} />
                {item.audio_url ? "Regenerar" : "Generar"}
              </Button>
            ) : null}
          </div>
          {ttsOpen ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(event) => {
                event.preventDefault()
                act(() => saveTtsText(item.item_id, tts))
              }}>
              <Input
                lang={item.language}
                dir="rtl"
                value={tts}
                onChange={(event) => setTts(event.target.value)}
                placeholder={item.native_script}
                aria-label="Texto que lee la voz"
                className="h-7 w-44 text-base"
              />
              <Button type="submit" size="xs" disabled={pending || tts === (item.tts_text ?? "")}>
                Guardar y regenerar
              </Button>
            </form>
          ) : (
            <button
              type="button"
              className="w-fit text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
              onClick={() => setTtsOpen(true)}>
              La voz lo lee mal: darle otro texto
            </button>
          )}
          {item.tts_text ? (
            <span className="text-xs text-muted-foreground">
              La voz lee: <span lang={item.language} dir="rtl">{item.tts_text}</span>
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="align-top text-right">
        {reviewed ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => act(() => setReviewed(item.item_id, false))}>
            <Undo2 />
            Revisada
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={pending || !item.audio_url || !item.phonetic_display}
            title={!item.audio_url ? "Escucha el audio antes de darla por buena" : "Audio y pronunciación coinciden"}
            onClick={() => act(() => setReviewed(item.item_id, true))}>
            <Check />
            Correcta
          </Button>
        )}
        {error ? (
          <p role="alert" className="mt-1 max-w-48 text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <div className="mt-2 flex justify-end">
          <DeleteItemButton itemId={item.item_id} word={item.native_script} />
        </div>
      </TableCell>
    </TableRow>
  )
}
