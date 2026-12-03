FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace
COPY --chmod=0755 gradlew ./
COPY settings.gradle ./
COPY gradle/wrapper/ gradle/wrapper/
COPY backend/build.gradle backend/
COPY backend/src/main/ backend/src/main/
RUN --mount=type=cache,target=/root/.gradle ./gradlew --no-daemon :backend:bootJar

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S align && adduser -S -G align align
COPY --from=build /workspace/backend/build/libs/*.jar /app/align.jar
USER align
EXPOSE 8082
ENTRYPOINT ["java", "-jar", "/app/align.jar"]
