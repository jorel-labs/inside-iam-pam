# Le poste de travail de Karim : un client SSH et le client du coffre.
FROM openbao/openbao:2.7.4
USER root
RUN apk add --no-cache openssh-client bash && adduser -D -s /bin/bash karim
USER karim
WORKDIR /home/karim
ENV BAO_ADDR=http://coffre:8200 HOME=/home/karim
ENTRYPOINT []
CMD ["sleep", "infinity"]
