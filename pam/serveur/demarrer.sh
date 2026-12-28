#!/bin/sh
# Serveur fictif du labo PAM. Le journal SSH est lisible avec : ./labo pam journal
mkdir -p /run/sshd /etc/ssh/cles /journal
[ -f /etc/ssh/cles/ssh_host_ed25519_key ] || ssh-keygen -q -t ed25519 -N '' -f /etc/ssh/cles/ssh_host_ed25519_key
touch /etc/ssh/cles/coffre.pub /journal/ssh.log && chmod 644 /etc/ssh/cles/coffre.pub /journal/ssh.log
/usr/sbin/sshd -D -E /journal/ssh.log &
exec tail -F /journal/ssh.log
