FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline -DincludeScope=runtime
COPY src src
# The tests start a real Postgres, so they run in CI rather than here.
RUN mvn -q -B package -Dmaven.test.skip=true

FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system krikbuzz
USER krikbuzz
COPY --from=build /app/target/krikbuzz-api.jar app.jar
# Sized for Render's free plan: 512 MB and a tenth of a CPU. The light compiler shortens the start.
ENV JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -Xmx220m -Xss512k -XX:MaxMetaspaceSize=140m -XX:ReservedCodeCacheSize=48m -XX:TieredStopAtLevel=1"
CMD ["java", "-jar", "app.jar"]
