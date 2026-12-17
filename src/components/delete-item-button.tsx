"use client"

import { useState, useTransition } from "react"
import { Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { removeItem } from "@/lib/item-actions"

/**
 * Removes a word, after an inline confirmation: it leaves the top words, macros and noun packs and the users
 * lose their progress on it (docs/11 §3.4). The list refreshes without it.
 */
export function DeleteItemButton({ itemId, word }: { itemId: number; word: string }) {
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove() {
    setError(null)
    startTransition(async () => {
      const result = await removeItem(itemId)
      if (result.error) setError(result.error)
      else setConfirming(false)
    })
  }

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        title={`Eliminar «${word}»`}
        aria-label={`Eliminar «${word}»`}
        onClick={() => setConfirming(true)}>
        <Trash2 />
      </Button>
    )
  }

  return (
    <div role="alertdialog" aria-label={`Eliminar «${word}»`} className="grid w-60 gap-2 text-left whitespace-normal">
      <p className="text-xs text-muted-foreground">
        ¿Eliminar <span lang="und" dir="auto" className="font-medium text-foreground">{word}</span>? Sale de todas las
        listas y los usuarios pierden su progreso en ella. No se puede deshacer.
      </p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={remove}>
          {pending ? "Eliminando…" : "Eliminar"}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
          Cancelar
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
