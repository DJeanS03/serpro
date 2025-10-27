maravilha! aqui vai um **resumo “de bolso”** com **todos os códigos que funcionaram**, em **PowerShell**, na ordem certa — desde os dados necessários até baixar **declaração** e **recibo**. Mantive tudo compacto e comentado.

---

# 0) Pré-requisitos (variáveis)

```powershell
# credenciais do app no SERPRO
$CLIENT_ID     = '<CONSUMER_KEY>'
$CLIENT_SECRET = '<CONSUMER_SECRET>'

# CNPJs
$CNPJ_CONTRATANTE  = '<CNPJ do contratante (e-CNPJ do PFX)>'
$CNPJ_CONTRIBUINTE = '<CNPJ do cliente>'

# ambiente (use trial OU prod, mas sempre o mesmo em todo o fluxo)
$BASE = 'https://gateway.apiserpro.serpro.gov.br/integra-contador/v1'
# $BASE = 'https://gateway.apiserpro.serpro.gov.br/integra-contador-trial/v1' # se for sandbox

# certificado e-CNPJ para /authenticate
$PFX_PATH = 'C:\caminho\certificado.p12'
$PFX_PASS = '<senha_do_pfx>'

# período padrão (AAAAMM) e ano
$PA  = '202501'
$ANO = '2025'
```

---

# 1) /token → **access_token** (OAuth)

```powershell
# Basic base64(client:secret)
$pair  = "${CLIENT_ID}:${CLIENT_SECRET}"
$basic = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($pair))
$headers = @{ Authorization = "Basic $basic" }

# grant_type=client_credentials
$tok = Invoke-RestMethod -Method POST `
  -Uri 'https://gateway.apiserpro.serpro.gov.br/token' `
  -Headers $headers `
  -ContentType 'application/x-www-form-urlencoded' `
  -Body 'grant_type=client_credentials'

$ACCESS = [string]$tok.access_token
```

✅ Dica: para conferir sem vazar, use:

```powershell
"len access_token = $($ACCESS.Length)"
```

---

# 2) /authenticate → **JWT** (com certificado)

```powershell
# carregar certificado PFX
Add-Type -AssemblyName System.Security
$cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2(
  $PFX_PATH, $PFX_PASS,
  [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::Exportable
)

# cabeçalhos (para /authenticate é Authorization: Basic + Role-Type)
$headersAuth = @{
  Authorization = "Basic $basic"
  'Role-Type'   = 'TERCEIROS'
}

# corpo
$authBody = @{
  tokenAutorizacao = $ACCESS
  cnpj             = $CNPJ_CONTRATANTE
  decrypt          = "true"
} | ConvertTo-Json

# chamada
$jwtResp = Invoke-RestMethod -Method POST `
  -Uri 'https://autenticacao.sapi.serpro.gov.br/authenticate' `
  -Certificate $cert `
  -Headers $headersAuth `
  -ContentType 'application/json' `
  -Body $authBody

$JWT = $jwtResp.jwt_token; if (-not $JWT) { $JWT = $jwtResp.token }
"len jwt_token = $($JWT.Length)"
```

---

# 3) Cabeçalhos de consulta (para os serviços PGDASD)

```powershell
$headersConsulta = @{
  Authorization   = "Bearer $ACCESS"  # <-- aqui é Bearer
  jwt_token       = $JWT              # <-- sem 'Bearer'
  'X-Request-Tag' = "PGDASD-$(Get-Date -UFormat %s)"
}
```

---

# 4) CONSULTIMADECREC14 → **pegar numeroDeclaracao** do período (AAAAMM)

> **Atenção:** `dados` precisa ser **string JSON** (aspas escapadas).

```powershell
$dados14 = "{ `"periodoApuracao`": `"$PA`" }"

$body14 = @{
  contratante      = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  autorPedidoDados = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  contribuinte     = @{ numero = $CNPJ_CONTRIBUINTE; tipo = 2 }
  pedidoDados      = @{
    idSistema     = 'PGDASD'
    idServico     = 'CONSULTIMADECREC14'
    versaoSistema = '1.0'
    dados         = $dados14
  }
} | ConvertTo-Json -Depth 8

$resp14 = Invoke-RestMethod -Method POST `
  -Uri "$BASE/Consultar" `
  -Headers $headersConsulta `
  -ContentType 'application/json' `
  -Body $body14

# o campo 'dados' vem como STRING JSON
$obj14 = $resp14.dados | ConvertFrom-Json
$numeroDeclaracao = $obj14.numeroDeclaracao
"numeroDeclaracao = $numeroDeclaracao"
```

> Observação: em alguns retornos do 14 já vêm `declaracao/recibo` com `pdf` embutido. Se vier, basta decodificar como no passo 6. No geral, usamos o **15** para baixar.

---

# 5) CONSDECREC15 → **baixar Declaração e Recibo** (PDFs)

```powershell
$dados15 = "{ `"numeroDeclaracao`": `"$numeroDeclaracao`" }"

$body15 = @{
  contratante      = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  autorPedidoDados = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  contribuinte     = @{ numero = $CNPJ_CONTRIBUINTE; tipo = 2 }
  pedidoDados      = @{
    idSistema     = 'PGDASD'
    idServico     = 'CONSDECREC15'
    versaoSistema = '1.0'
    dados         = $dados15
  }
} | ConvertTo-Json -Depth 8

$resp15 = Invoke-RestMethod -Method POST `
  -Uri "$BASE/Consultar" `
  -Headers $headersConsulta `
  -ContentType 'application/json' `
  -Body $body15

$d = $resp15.dados | ConvertFrom-Json

$decNome = $d.declaracao.nomeArquivo
$decB64  = $d.declaracao.pdf; if (-not $decB64) { $decB64 = $d.declaracao.conteudo }

$recNome = $d.recibo.nomeArquivo
$recB64  = $d.recibo.pdf; if (-not $recB64) { $recB64 = $d.recibo.conteudo }

[IO.File]::WriteAllBytes($decNome, [Convert]::FromBase64String($decB64))
[IO.File]::WriteAllBytes($recNome, [Convert]::FromBase64String($recB64))
"Salvos: $decNome | $recNome"
```

---

# 6) CONSDECLARACAO13 → **listar períodos do ano**

```powershell
$dados13 = "{ `"anoCalendario`": `"$ANO`" }"

$body13 = @{
  contratante      = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  autorPedidoDados = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  contribuinte     = @{ numero = $CNPJ_CONTRIBUINTE; tipo = 2 }
  pedidoDados      = @{
    idSistema     = 'PGDASD'
    idServico     = 'CONSDECLARACAO13'
    versaoSistema = '1.0'
    dados         = $dados13
  }
} | ConvertTo-Json -Depth 8

$resp13 = Invoke-RestMethod -Method POST `
  -Uri "$BASE/Consultar" `
  -Headers $headersConsulta `
  -ContentType 'application/json' `
  -Body $body13

# parse do 'dados' → geralmente: { anoCalendario, periodos: [...] }
$dados13Obj = $resp13.dados | ConvertFrom-Json
$periodos   = @($dados13Obj.periodos)     # cada item costuma ter: periodoApuracao, operacoes

# só para visual: listar os PAs retornados
$periodos | Select-Object -ExpandProperty periodoApuracao
```

---

# 7) Pegar **numeroDeclaracao** de TODOS os períodos (varrendo o 14)

Função (reutilizável):

```powershell
function Get-NumeroDeclaracaoByPA {
  param([Parameter(Mandatory=$true)][string]$PA)

  $headers = $headersConsulta
  $dados14 = "{ `"periodoApuracao`": `"$PA`" }"
  $body14  = @{
    contratante      = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
    autorPedidoDados = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
    contribuinte     = @{ numero = $CNPJ_CONTRIBUINTE; tipo = 2 }
    pedidoDados      = @{
      idSistema     = 'PGDASD'
      idServico     = 'CONSULTIMADECREC14'
      versaoSistema = '1.0'
      dados         = $dados14
    }
  } | ConvertTo-Json -Depth 8

  try {
    $r = Invoke-RestMethod -Method POST -Uri "$BASE/Consultar" -Headers $headers -ContentType 'application/json' -Body $body14
    $d = $r.dados | ConvertFrom-Json
    [pscustomobject]@{ PA = $PA; NumeroDeclaracao = $d.numeroDeclaracao; Ok = [bool]$d.numeroDeclaracao }
  } catch {
    [pscustomobject]@{ PA = $PA; NumeroDeclaracao = $null; Ok = $false; Erro = $_.Exception.Message }
  }
}
```

Varredura + CSV:

```powershell
$pas = @($periodos | Select-Object -ExpandProperty periodoApuracao)

$results = foreach ($pa in $pas) {
  Start-Sleep -Milliseconds 300
  Get-NumeroDeclaracaoByPA -PA $pa
}

$results | Sort-Object PA | Format-Table -Auto
$results | Export-Csv ".\declaracoes_${ANO}_com_numero.csv" -NoTypeInformation -Encoding UTF8
```

---

# 8) Baixar PDFs de **um** período da lista

```powershell
$PA_ALVO = '202504'   # escolha na sua lista
$NUM = ($results | Where-Object { $_.PA -eq $PA_ALVO } | Select-Object -ExpandProperty NumeroDeclaracao)

$dados15 = "{ `"numeroDeclaracao`": `"$NUM`" }"
$body15  = @{
  contratante      = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  autorPedidoDados = @{ numero = $CNPJ_CONTRATANTE;  tipo = 2 }
  contribuinte     = @{ numero = $CNPJ_CONTRIBUINTE; tipo = 2 }
  pedidoDados      = @{
    idSistema     = 'PGDASD'
    idServico     = 'CONSDECREC15'
    versaoSistema = '1.0'
    dados         = $dados15
  }
} | ConvertTo-Json -Depth 8

$resp15 = Invoke-RestMethod -Method POST -Uri "$BASE/Consultar" -Headers $headersConsulta -ContentType 'application/json' -Body $body15
$d = $resp15.dados | ConvertFrom-Json

[IO.File]::WriteAllBytes($d.declaracao.nomeArquivo, [Convert]::FromBase64String($d.declaracao.pdf ?? $d.declaracao.conteudo))
[IO.File]::WriteAllBytes($d.recibo.nomeArquivo,     [Convert]::FromBase64String($d.recibo.pdf     ?? $d.recibo.conteudo))
```

---

## Pegadinhas (e como você evitou)

* **Ambiente**: não misture `trial` com `prod`. Use o **mesmo** desde o `/token` até os `Consultar`.
* **/authenticate**: `Authorization: Basic base64(client:secret)` **e** `Role-Type: TERCEIROS`, com **certificado PFX**.
* **PGDASD /Consultar**: `Authorization: Bearer <access_token>` **e** `jwt_token: <JWT>` (sem “Bearer”).
* **`dados`**: **string JSON**, não objeto (use aspas escapadas).
* **CNPJs**: `contratante/autorPedidoDados` = do certificado/contratante; `contribuinte` = do cliente.
* **PowerShell**: `elseif/else` precisam estar **no mesmo bloco** do `if`; `ConvertTo-Json -Depth 8` (ou mais) para não truncar.

se quiser, te mando um **script único .ps1** que recebe `ANO` e baixa tudo em lote (um PDF de declaração e um de recibo para cada PA que tiver número de declaração).
