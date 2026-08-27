FROM nginx:alpine

# Valores por defecto; en produccion se sobreescriben con env_file (ver docs/DEPLOY.md).
# MYHANDY_API_KEY vacio = la app debe enviar su propia key desde Configuracion.
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS hace que el entrypoint exporte NGINX_LOCAL_RESOLVERS
# (los nameservers de /etc/resolv.conf) para la directiva `resolver` del proxy.
# NGINX_ENVSUBST_FILTER limita envsubst a esas variables: $uri, $host, etc. quedan intactos.
ENV MYHANDY_API_URL=https://api.myhandy.tools \
    MYHANDY_API_KEY="" \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENVSUBST_FILTER="^(MYHANDY_|NGINX_LOCAL_RESOLVERS)"

COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY . /usr/share/nginx/html
EXPOSE 80
