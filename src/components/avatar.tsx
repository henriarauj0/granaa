/** Foto de perfil ou, sem foto, a inicial do nome. Decorativo: o nome sempre aparece ao lado. */
export function Avatar({ photo, name, className = "size-12 text-lg" }: { photo?: string | null; name: string; className?: string }) {
  return (
    <span className={`glass-round flex shrink-0 items-center justify-center overflow-hidden rounded-full font-medium ${className}`} aria-hidden>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem já reduzida, embutida no perfil
        <img src={photo} alt="" className="size-full object-cover" />
      ) : (
        (name.trim().charAt(0) || "G").toUpperCase()
      )}
    </span>
  );
}
