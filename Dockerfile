# 1. Web: the Vite build of the React app writes /app/dist.
FROM node:24-alpine AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# Only the files Vite reads: no backend, engine or forge sources, so a change there
# no longer rebuilds or invalidates this stage.
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY resources ./resources
# resources/js/lib/deckAnalytics.ts imports this file as raw text.
COPY backend/src/main/resources/bracket/two-card-wins.txt ./backend/src/main/resources/bracket/two-card-wins.txt
RUN npm run build

# 2. Build: Forge modules and the Spring Boot backend, with the built UI as static resources.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml ./
COPY forge ./forge
COPY engine ./engine
COPY backend ./backend
COPY --from=web /app/dist ./backend/src/main/resources/static
# Maven Central answers 429 when it is busy, and Maven gives up after 3 retries: wait longer instead.
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -ntp -Daether.connector.http.retryHandler.count=8 -pl backend -am package -Dmaven.test.skip=true \
 && cp backend/target/manaforge-backend.jar /src/app.jar

# 3. Runtime: JRE, non-root user, Forge card resources.
# The Ubuntu-based image provides bash for the health check and useradd for the user.
FROM eclipse-temurin:21-jre AS runtime
ENV SPRING_PROFILES_ACTIVE=prod \
    MANAFORGE_FORGE_RES_DIR=/app/forge-gui \
    MANAFORGE_IMAGES_CACHE_DIR=/app/data/card-images \
    MANAFORGE_MOBILE_BUNDLED_DIR=/app/mobile-release \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+UseG1GC"
WORKDIR /app
RUN groupadd --system --gid 10001 manaforge \
 && useradd --system --uid 10001 --gid manaforge --create-home --home-dir /home/manaforge --shell /usr/sbin/nologin manaforge \
 && mkdir -p /app/data/card-images /app/forge-gui/data /app/forge-gui/cache \
 && chown manaforge:manaforge /app/forge-gui \
 && chown -R manaforge:manaforge /app/data /app/forge-gui/data /app/forge-gui/cache
COPY --from=build /src/app.jar /app/app.jar
COPY --from=build /src/forge/forge-gui/res /app/forge-gui/res
# The Android app the site hands out.
COPY mobile-release /app/mobile-release
COPY LICENSE.md /app/LICENSE.md
USER manaforge
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080 && printf 'GET /api/health HTTP/1.0\\r\\nHost: localhost\\r\\n\\r\\n' >&3 && read -r line <&3 && [[ $line == *' 200 '* ]]"]
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
