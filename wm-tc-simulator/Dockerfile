FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY target/wm-tc-simulator-1.0.0.jar app.jar
RUN mkdir -p /var/log/wm-tc
EXPOSE 8083 9012
ENTRYPOINT ["java","-jar","app.jar"]
