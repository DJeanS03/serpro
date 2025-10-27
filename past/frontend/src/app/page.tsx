"use client";

import { useState } from "react";

export default function Home() {
  const [cnpj, setCnpj] = useState("");
  const [token, setToken] = useState("");
  const [ano, setAno] = useState(2021);
  const [dados, setDados] = useState<any>(null);

  const consultarFaturamento = async () => {
    const res = await fetch(`/api/serpro/consulta-faturamento?cnpj=${cnpj}&tokenCompartilhamento=${token}&ano=${ano}`);
    const data = await res.json();
    setDados(data);
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Consulta de Faturamento</h1>
      <input
        type="text"
        value={cnpj}
        onChange={(e) => setCnpj(e.target.value)}
        placeholder="Digite o CNPJ"
        className="mb-4 p-2 border"
      />
      <input
        type="text"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="Digite o Token de Compartilhamento"
        className="mb-4 p-2 border"
      />
      <button onClick={consultarFaturamento} className="mb-4 p-2 bg-blue-500 text-white">
        Consultar
      </button>

      {dados && (
        <div>
          <h2>Resultado</h2>
          <pre>{JSON.stringify(dados, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
