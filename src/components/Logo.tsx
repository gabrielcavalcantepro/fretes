import { useState } from "react";
import "./Logo.css";

// Ordem de tentativa dos formatos aceitos. Basta colocar o arquivo em
// public/logo.<extensão> com um destes nomes — veja README para detalhes.
const CANDIDATES = ["/logo.svg", "/logo.png", "/logo.webp", "/logo.jpg", "/logo.jpeg"];

export function Logo() {
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [exhausted, setExhausted] = useState(false);

  if (exhausted) {
    return (
      <div className="logo logo--fallback" role="img" aria-label="Dashboard de Frete">
        Dashboard de Frete
      </div>
    );
  }

  return (
    <img
      className="logo"
      src={CANDIDATES[candidateIndex]}
      alt="Logo da empresa"
      onError={() => {
        if (candidateIndex + 1 < CANDIDATES.length) {
          setCandidateIndex(candidateIndex + 1);
        } else {
          setExhausted(true);
        }
      }}
    />
  );
}
