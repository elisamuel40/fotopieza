# Desplegar fotopieza

Fotopieza es un sitio estatico servido por `nginx:alpine`. Desde la version con soporte de
`api.myhandy.tools`, el mismo nginx hace de proxy para quitar el fondo de las fotos, asi que
el contenedor necesita dos variables de entorno.

## Variables de entorno

| Variable | Obligatoria | Valor por defecto | Descripcion |
|---|---|---|---|
| `MYHANDY_API_URL` | No | `https://api.myhandy.tools` | URL base de la API, sin barra final. En el homelab usa `http://host.docker.internal:8811` (gateway nativo; evita Cloudflare y su limite de 100 s). |
| `MYHANDY_API_KEY` | No | vacio | Key que nginx inyecta como `Authorization: Bearer` cuando la app no envia una propia. Si se deja vacia, cada dispositivo debe escribir su key en **Configuracion > Remover Fondo**. |

El `Dockerfile` ya fija `NGINX_ENVSUBST_FILTER` (envsubst solo toca `MYHANDY_*` y
`NGINX_LOCAL_RESOLVERS` en `docker/nginx.conf.template`; `$uri`, `$host`, etc. quedan intactos)
y `NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1` (el entrypoint exporta los nameservers del contenedor
para la directiva `resolver` del proxy). No sobreescribas ninguna de las dos.

Si un valor contiene `$`, escribelo como `$$` en el `env_file`; docker compose lo mutila
sin avisar en caso contrario.

## Que expone el proxy

Solo dos rutas, ambas exactas (sin comodin, para no exponer el resto de la API con la key):

- `POST /api/bg/remove` -> `MYHANDY_API_URL/v1/image/remove-background` (multipart, campo `file`, hasta 25 MB, timeout 90 s).
- `GET /api/bg/health` -> `MYHANDY_API_URL/health` (sin auth; solo para verificar).

Cualquier otra ruta bajo `/api/` cae en `try_files` y devuelve `camera.html`.

## Homelab (compose central)

En el homelab **no se usa** el `docker-compose.yml` de este repo. El servicio vive en
`~/homelab/docker-compose.yml` con `build: ./fotopieza` y el checkout en `~/homelab/fotopieza`
(rama `multi-page-restructure`).

1. Crea `~/homelab/.env.fotopieza` (modo 600):

   ```dotenv
   MYHANDY_API_KEY=<key generada con scripts/gen_api_key.py --name fotopieza>
   MYHANDY_API_URL=http://host.docker.internal:8811
   ```

2. Añade el `env_file` al servicio en el compose central:

   ```yaml
   fotopieza:
     build: ./fotopieza
     env_file:
       - .env.fotopieza
     ports:
       - "8082:80"
   ```

3. Actualiza el checkout y reconstruye:

   ```bash
   cd ~/homelab/fotopieza && git pull
   cd ~/homelab && docker compose up -d fotopieza --build
   ```

## Verificar el despliegue

```bash
# La plantilla se renderizo bien: $uri intacto y la key presente
docker exec fotopieza nginx -t
docker exec fotopieza grep -E 'try_files|Bearer' /etc/nginx/conf.d/default.conf

# La app responde
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8082/camera.html      # 200

# El proxy llega a la API
curl -s http://localhost:8082/api/bg/health                                     # {"status":"ok"}

# Quitar fondo de verdad (usa la key del servidor)
curl -s -o /tmp/sinfondo.png -w '%{http_code}\n' \
  -X POST -F file=@foto.jpg http://localhost:8082/api/bg/remove                  # 200 + PNG

# Nada del repo que no deba servirse (.git, .env, Dockerfile... no entran en la imagen: .dockerignore)
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8082/docker/nginx.conf.template   # 404
```

Codigos del proxy que conviene reconocer: `401`/`403` key invalida o vacia, `413` imagen
mayor de 25 MB, `429` limite del gateway (10 peticiones/minuto en esta ruta; la app reintenta
sola dos veces), `502`/`504` la API no responde.

## Desarrollo local

```bash
cp .env.example .env      # rellena MYHANDY_API_KEY si tienes una
docker compose up --build # http://localhost:8082
```
