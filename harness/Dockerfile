FROM golang:1.23-alpine AS builder
WORKDIR /app
COPY go.mod ./
COPY cmd ./cmd
COPY internal ./internal
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /harness ./cmd/harness

FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY --from=builder /harness /usr/local/bin/harness
RUN mkdir -p /var/p2s
ENV PORT=8080 DATA_ROOT=/var/p2s
EXPOSE 8080
CMD ["/usr/local/bin/harness"]
