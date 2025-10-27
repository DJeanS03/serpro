# === SERPRO OAuth ===
$SERPRO_HOST       = 'https://gateway.apiserpro.serpro.gov.br'
$SERPRO_TOKEN_PATH = '/token'
$SERPRO_AUTH_URL   = "$SERPRO_HOST$SERPRO_TOKEN_PATH"

# base64(client_id:client_secret) do SERPRO
$SERPRO_CLIENT_B64 = 'YWZ5ZjRScnk4Nm9Hc0RLbW5EaDN2aTlKcEZBYTpybkZTbnViUXFLZk5ZOXp5a1VUX2ZiVG1mU1Fh'

# === Integra / Autenticação ===
$INTEGRA_AUTH_HOST  = 'https://autenticacao.sapi.serpro.gov.br'
$INTEGRA_AUTH_PATH  = '/authenticate'
$INTEGRA_AUTH_URL   = "$INTEGRA_AUTH_HOST$INTEGRA_AUTH_PATH"
$INTEGRA_CLIENT_B64 = 'YWZ5ZjRScnk4Nm9Hc0RLbW5EaDN2aTlKcEZBYTpybkZTbnViUXFLZk5ZOXp5a1VUX2ZiVG1mU1Fh'
$INTEGRA_ROLE_TYPE  = 'TERCEIROS'

# === Gateway Integra (consultas) ===
$INTEGRA_GW_HOST    = 'https://gateway.apiserpro.serpro.gov.br'
$INTEGRA_CONSULTAR_PATH = '/integra-contador/v1/Consultar'

# === Certificado cliente (PFX) ===
$SERPRO_CERT_PFX_PATH     = 'D:\códigos\Copartners\api_serpro\pgdasd-nest\secrets\4b77250718664292.pfx'
$SERPRO_CERT_PFX_PASSWORD = 'Cont123@'



# checar se as URLs estão preenchidas
"SERPRO_AUTH_URL = $SERPRO_AUTH_URL"
"INTEGRA_AUTH_URL = $INTEGRA_AUTH_URL"

# checar se o arquivo .pfx existe
Test-Path $SERPRO_CERT_PFX_PATH



# pega o JWT
$jwtResp = curl.exe -s --cert-type P12 --cert "${SERPRO_CERT_PFX_PATH}:$SERPRO_CERT_PFX_PASSWORD" `
  -H "Authorization: Basic $INTEGRA_CLIENT_B64" `
  -H "Role-Type: $INTEGRA_ROLE_TYPE" `
  -H "Accept: application/json" `
  -H "Content-Type: application/x-www-form-urlencoded" `
  --data "grant_type=client_credentials" `
  "$INTEGRA_AUTH_URL"

# debug opcional
$jwtResp
$jwtObj = $jwtResp | ConvertFrom-Json
$jwtObj | Format-List * -Force

# algumas implementações usam 'token' ao invés de 'jwt_token'
$jwt = $jwtObj.jwt_token
if (-not $jwt) { $jwt = $jwtObj.token }
$jwt
