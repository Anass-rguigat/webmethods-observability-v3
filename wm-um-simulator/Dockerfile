FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY target/wm-um-simulator-1.0.0.jar app.jar
RUN mkdir -p /var/log/wm-um
EXPOSE 8082 9011
ENTRYPOINT ["java","-jar","app.jar"]
