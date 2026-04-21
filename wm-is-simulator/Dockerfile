FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY target/wm-is-simulator-1.0.0.jar app.jar
RUN mkdir -p /var/log/wm-is
EXPOSE 8081 9010
ENTRYPOINT ["java","-jar","app.jar"]
