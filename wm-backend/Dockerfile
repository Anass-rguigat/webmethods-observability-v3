FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY target/wm-backend-1.0.0.jar app.jar
EXPOSE 8090
ENTRYPOINT ["java","-jar","app.jar"]
