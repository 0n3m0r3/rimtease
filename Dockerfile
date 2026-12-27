# Official nginxinc/nginx-unprivileged stable-alpine index (linux/arm64 + linux/amd64).
FROM docker.io/nginxinc/nginx-unprivileged@sha256:adf5042a17f4ecdd200c595fa9ffd1be37efb18f89a830bd1a00e4ab4d59d42c

COPY --chown=1000:1000 deploy/nginx.conf /etc/nginx/nginx.conf
COPY --chown=1000:1000 _site/ /srv/rimtease/

USER 1000:1000
EXPOSE 8080
ENTRYPOINT []
CMD ["nginx", "-c", "/etc/nginx/nginx.conf", "-g", "daemon off;"]
