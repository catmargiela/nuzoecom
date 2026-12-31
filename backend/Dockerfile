# Built from the repository root: the image holds the API and the back-office interface it serves.
FROM oven/bun:1.5.0 AS bun

FROM node:26-slim AS admin
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /admin
COPY admin/package.json admin/bun.lock ./
RUN bun install --frozen-lockfile
COPY admin/ ./
RUN bun run build

FROM golang:1.27.5 AS build
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/nuzo ./cmd/nuzo && mkdir -p /out/media

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/nuzo /nuzo
COPY --from=admin /admin/dist /admin
# A new volume mounted here takes this folder's owner.
COPY --from=build --chown=nonroot:nonroot /out/media /data/media
ENV ADDR=0.0.0.0:8080 MEDIA_DIR=/data/media ADMIN_DIR=/admin
EXPOSE 8080
ENTRYPOINT ["/nuzo"]
CMD ["serve"]
