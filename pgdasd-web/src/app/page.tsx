"use client";

import { useMemo, useState } from "react";

type Periodo = { pa: string; numeroDeclaracao: string | null };

const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000/v1";

function onlyDigits(v: string) { return v.replace(/\D+/g, ""); }
function isValidCnpj14(v: string) { return /^\d{14}$/.test(v); }
function isValidAno(v: string) { return /^\d{4}$/.test(v); }

export default function Home() {
  const [cnpj, setCnpj] = useState("");
  const [ano, setAno] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [consultou, setConsultou] = useState(false);

  const cnpjClean = useMemo(() => onlyDigits(cnpj), [cnpj]);
  const canBuscar = isValidCnpj14(cnpjClean) && isValidAno(ano) && !loading;

  async function buscarPeriodos() {
    try {
      setErro(null);
      setLoading(true);
      setConsultou(false);
      setPeriodos([]);

      const resp = await fetch(`${API}/pgdasd/periodos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnpjContribuinte: cnpjClean, ano }),
      });

      if (!resp.ok) {
        if (resp.status === 404) {
          setErro("Não encontramos períodos para este CNPJ e ano. Verifique os dados e tente novamente.");
          setConsultou(true);
          return;
        }
        const txt = await resp.text();
        throw new Error(`Erro ${resp.status}: ${txt}`);
      }

      const data = await resp.json() as { periodos: Periodo[] };
      setPeriodos(data.periodos ?? []);
      setConsultou(true);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setErro(msg);
      setConsultou(true);
    } finally {
      setLoading(false);
    }
  }

  function baixar(pa: string, tipo: "declaracao" | "recibo", numeroDeclaracao?: string | null) {
    const qs = new URLSearchParams({
      cnpjContribuinte: cnpjClean,
      tipo,
      ...(numeroDeclaracao ? { numeroDeclaracao } : { pa }),
    });
    const url = `${API}/pgdasd/download?${qs.toString()}`;
    window.open(url, "_blank");
  }

  return (
    <main className="min-h-dvh bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-3xl p-6">
        <h1 className="text-2xl font-semibold mb-4">PGDASD — Consulta & Download</h1>

        <div className="rounded-lg border bg-white p-4 shadow-sm mb-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1">CNPJ do contribuinte</label>
              <input
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="__.___.___/____-__"
                className="w-full rounded border px-3 py-2 outline-none focus:ring"
                inputMode="numeric"
              />
              {!isValidCnpj14(cnpjClean) && cnpj.length > 0 && (
                <p className="text-xs text-red-600 mt-1">Informe 14 dígitos.</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Ano (AAAA)</label>
              <input
                value={ano}
                onChange={(e) => setAno(e.target.value)}
                placeholder="2025"
                className="w-full rounded border px-3 py-2 outline-none focus:ring"
                inputMode="numeric"
              />
              {!isValidAno(ano) && ano.length > 0 && (
                <p className="text-xs text-red-600 mt-1">Ano inválido.</p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <button
              onClick={buscarPeriodos}
              disabled={!canBuscar}
              className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
            >
              {loading ? "Buscando..." : "Buscar períodos"}
            </button>
          </div>

          {erro && <p className="mt-3 text-sm text-red-600">⚠️ CNPJ não encontrado</p>}
        </div>

        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <h2 className="text-lg font-medium mb-3">Períodos</h2>

          {!consultou && periodos.length === 0 && !loading && (
            <p className="text-sm text-gray-600">Nenhum período carregado ainda.</p>
          )}

          {consultou && periodos.length === 0 && !loading && !erro && (
            <p className="text-sm text-gray-600">
              Não encontramos períodos para este CNPJ e ano.
            </p>
          )}

          {periodos.length > 0 && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2 pr-4">Período (PA)</th>
                    <th className="py-2 pr-4">Nº Declaração</th>
                    <th className="py-2 pr-4">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {periodos.map((p) => (
                    <tr key={p.pa} className="border-b last:border-0">
                      <td className="py-2 pr-4 tabular-nums">{p.pa}</td>
                      <td className="py-2 pr-4 tabular-nums">{p.numeroDeclaracao ?? "—"}</td>
                      <td className="py-2 pr-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => baixar(p.pa, "declaracao", p.numeroDeclaracao ?? undefined)}
                            className="rounded border px-3 py-1"
                          >
                            Baixar declaração
                          </button>
                          <button
                            onClick={() => baixar(p.pa, "recibo", p.numeroDeclaracao ?? undefined)}
                            className="rounded border px-3 py-1"
                          >
                            Baixar recibo
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
