import { useEffect, useState } from "react";
import { fetchImage } from "../api.js";
import Modal from "./Modal.jsx";

// Shows the ID card photo of one purchase (loaded with the user's login, never from a public link).
export default function IdPhoto({ purchaseId }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [big, setBig] = useState(false);

  useEffect(() => {
    let made = "";
    let cancelled = false;

    fetchImage("/purchases/" + purchaseId + "/id-photo")
      .then((u) => { made = u; if (!cancelled) setUrl(u); })
      .catch((e) => !cancelled && setError(e.message));

    return () => { cancelled = true; if (made) URL.revokeObjectURL(made); };
  }, [purchaseId]);

  if (error) return <p className="meta">{error}</p>;
  if (!url) return <p className="meta"><span className="spinner" aria-hidden="true" /> Loading ID photo...</p>;

  return (
    <>
      <button type="button" className="idthumb" onClick={() => setBig(true)} aria-label="Enlarge the ID card photo">
        <img src={url} alt="ID card of the buyer" />
      </button>
      {big ? <Modal title="ID card photo" onClose={() => setBig(false)}><img className="idbig" src={url} alt="ID card of the buyer, enlarged" /></Modal> : null}
    </>
  );
}
