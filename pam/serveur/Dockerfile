FROM debian:12-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openssh-server openssh-client procps nano && rm -rf /var/lib/apt/lists/* /etc/ssh/ssh_host_*
RUN useradd -m -s /bin/bash exploitation && echo 'exploitation:serveur-labo' | chpasswd && useradd -m -s /bin/bash urgence && passwd -d urgence && usermod -p '*' urgence \
 && printf 'nom;montant\nAwa;2400\nKarim;2700\nSalma;2600\n' > /home/exploitation/paie-janvier.csv && chown exploitation: /home/exploitation/paie-janvier.csv
COPY sshd_config /etc/ssh/sshd_config
COPY demarrer.sh /demarrer.sh
CMD ["sh", "/demarrer.sh"]
