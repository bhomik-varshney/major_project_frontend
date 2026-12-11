import { useEffect, useState, type ReactNode } from "react";
import { FileText, Loader2 } from "lucide-react";

/** Loads a private image (rendered PDF page) and shows it on a paper-like stage. */
export function PreviewPane({
  identity,
  load,
  label,
  banner,
  empty,
  busy,
}: {
  identity: string | null;
  load: (() => Promise<Blob>) | null;
  label: string;
  banner?: ReactNode;
  empty: ReactNode;
  busy?: string | null;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!identity || !load) {
      setUrl("");
      return;
    }
    let active = true;
    let local = "";
    setFailed(false);
    setUrl("");
    void load()
      .then((blob) => {
        if (!active) return;
        local = URL.createObjectURL(blob);
        setUrl(local);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (local) URL.revokeObjectURL(local);
    };
    // The identity (id + revision) binds the resource; the inline loader is not a change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity]);

  return (
    <div className="k-preview" aria-label={label}>
      {busy ? (
        <div className="k-preview-empty">
          <Loader2 size={20} className="animate-spin" aria-hidden="true" />
          <p>{busy}</p>
        </div>
      ) : identity && load ? (
        failed ? (
          <div className="k-preview-empty">
            <p>The preview could not load. Refresh and try again.</p>
          </div>
        ) : url ? (
          <figure>
            {banner && <figcaption>{banner}</figcaption>}
            <img src={url} alt={label} />
          </figure>
        ) : (
          <div className="k-preview-empty">
            <Loader2 size={20} className="animate-spin" aria-hidden="true" />
            <p>Loading preview…</p>
          </div>
        )
      ) : (
        <div className="k-preview-empty">
          <FileText size={26} aria-hidden="true" />
          {empty}
        </div>
      )}
    </div>
  );
}
