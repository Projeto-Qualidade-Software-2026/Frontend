import type { ChangeEvent } from 'react'
import type { Media } from './data'

// Mesmos limites da API (POST /publicacoes): imagem de até 5 MB, vídeo de até 50 MB.
const MB = 1024 * 1024
const LIMITS = { imagem: 5 * MB, video: 50 * MB }
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

// Lê a foto ou o vídeo escolhido no computador: devolve a prévia (data URL para imagem,
// endereço temporário do navegador para vídeo, pesado demais para data URL) e o arquivo,
// que sobe para a API junto com a publicação ou a mensagem.
export function readMedia(event: ChangeEvent<HTMLInputElement>, done: (media: Media, file: File) => void, fail: (message: string) => void) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  const tipo = file.type.startsWith('image/') ? 'imagem' : VIDEO_TYPES.includes(file.type) ? 'video' : null
  if (!tipo) { fail('Escolha uma imagem ou um vídeo MP4, WEBM ou MOV.'); return }
  if (file.size > LIMITS[tipo]) { fail(tipo === 'imagem' ? 'A imagem não pode ultrapassar 5 MB.' : 'O vídeo não pode ultrapassar 50 MB.'); return }

  if (tipo === 'video') { done({ tipo, url: URL.createObjectURL(file) }, file); return }
  const reader = new FileReader()
  reader.onload = () => done({ tipo, url: String(reader.result) }, file)
  reader.readAsDataURL(file)
}

// Foto de perfil, com os limites do POST /perfil/foto: JPG, PNG ou WEBP de até 2 MB.
// Devolve o arquivo (para enviar à API) e a prévia (data URL) para mostrar na hora.
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function readProfilePhoto(event: ChangeEvent<HTMLInputElement>, done: (file: File, preview: string) => void, fail: (message: string) => void) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!PHOTO_TYPES.includes(file.type)) { fail('A foto deve ser JPG, PNG ou WEBP.'); return }
  if (file.size > 2 * MB) { fail('A foto não pode ultrapassar 2 MB.'); return }
  const reader = new FileReader()
  reader.onload = () => done(file, String(reader.result))
  reader.readAsDataURL(file)
}
