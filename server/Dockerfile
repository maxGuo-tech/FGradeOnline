FROM node:24-alpine

WORKDIR /app

# 站点与后端
COPY server ./server
COPY FGradeOffline ./FGradeOffline

WORKDIR /app/server

ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data

# 数据卷（账号与存档）
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
