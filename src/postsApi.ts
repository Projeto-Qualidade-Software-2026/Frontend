// Curso, ano, bio e foto do perfil do usuário logado, como o GET /perfil devolve.
// A foto aqui pode ser a prévia local enquanto a nova ainda não foi enviada.
export type ProfileExtras = { curso: string; ano: string; bio: string; avatar: string | null }
