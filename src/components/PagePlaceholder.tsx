export default function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-3xl font-bold mb-2">{title}</h2>
      <p className="text-muted">{description}</p>
    </div>
  )
}
