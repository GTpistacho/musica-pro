import AiPanel from '@/features/ai/AiPanel'

export default function HomePage() {
  return (
    <div className="max-w-3xl">
      <h2 className="text-3xl font-bold mb-2">Inicio</h2>
      <p className="text-muted mb-6">Organiza tu biblioteca y descubre música nueva.</p>
      <AiPanel />
    </div>
  )
}
