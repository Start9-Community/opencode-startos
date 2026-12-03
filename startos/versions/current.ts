import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { homeDir, runUser } from '../utils'

export const current = VersionInfo.of({
  version: '2.4.1:3',
  releaseNotes: {
    en_US:
      'OpenCode now has a home for your work and the tools to do it. New sessions start in a persistent projects folder, and Git, Python, Node.js, and a C compiler are built in; tools the agent installs with npm, pip, or uv now survive restarts. OpenCode runs as an unprivileged user, and the new Install System Packages action adds Debian packages that stay installed. Set Up Git sets your commit name and email and gives you an SSH key for your git host. Connect Local Models uses the Ollama, vLLM, or llama.cpp service on this server. Existing sessions and projects carry over.',
    es_ES:
      'OpenCode ahora tiene un lugar para tu trabajo y las herramientas para hacerlo. Las sesiones nuevas empiezan en una carpeta de proyectos persistente, e incluye Git, Python, Node.js y un compilador de C; las herramientas que el agente instala con npm, pip o uv ahora sobreviven a los reinicios. OpenCode se ejecuta como un usuario sin privilegios, y la nueva acción Instalar paquetes del sistema añade paquetes de Debian que permanecen instalados. Configurar Git establece el nombre y el correo de tus commits y te da una clave SSH para tu servidor git. Conectar modelos locales usa el servicio Ollama, vLLM o llama.cpp de este servidor. Las sesiones y los proyectos existentes se conservan.',
    de_DE:
      'OpenCode hat jetzt einen Ort für Ihre Arbeit und die Werkzeuge dafür. Neue Sitzungen beginnen in einem dauerhaften Projektordner, und Git, Python, Node.js sowie ein C-Compiler sind enthalten; Werkzeuge, die der Agent mit npm, pip oder uv installiert, bleiben nach Neustarts erhalten. OpenCode läuft als Benutzer ohne Sonderrechte, und die neue Aktion „Systempakete installieren“ fügt Debian-Pakete hinzu, die installiert bleiben. „Git einrichten“ legt Namen und E-Mail Ihrer Commits fest und gibt Ihnen einen SSH-Schlüssel für Ihren Git-Host. „Lokale Modelle verbinden“ nutzt den Ollama-, vLLM- oder llama.cpp-Dienst auf diesem Server. Bestehende Sitzungen und Projekte bleiben erhalten.',
    pl_PL:
      'OpenCode ma teraz miejsce na Twoją pracę i narzędzia do niej. Nowe sesje zaczynają się w trwałym folderze projektów, a Git, Python, Node.js i kompilator C są wbudowane; narzędzia instalowane przez agenta za pomocą npm, pip lub uv przetrwają ponowne uruchomienia. OpenCode działa jako nieuprzywilejowany użytkownik, a nowa akcja Zainstaluj pakiety systemowe dodaje pakiety Debiana, które pozostają zainstalowane. Skonfiguruj Git ustawia imię i e-mail w commitach i daje klucz SSH dla Twojego serwera git. Połącz modele lokalne korzysta z usługi Ollama, vLLM lub llama.cpp na tym serwerze. Istniejące sesje i projekty zostają zachowane.',
    fr_FR:
      'OpenCode a désormais un emplacement pour votre travail et les outils pour le faire. Les nouvelles sessions démarrent dans un dossier de projets persistant, et Git, Python, Node.js et un compilateur C sont inclus ; les outils que l’agent installe avec npm, pip ou uv survivent désormais aux redémarrages. OpenCode s’exécute en tant qu’utilisateur sans privilèges, et la nouvelle action Installer des paquets système ajoute des paquets Debian qui restent installés. Configurer Git définit le nom et l’e-mail de vos commits et vous fournit une clé SSH pour votre hébergeur git. Connecter des modèles locaux utilise le service Ollama, vLLM ou llama.cpp de ce serveur. Les sessions et projets existants sont conservés.',
  },
  migrations: {
    // Releases up to 2.4.1:2 ran OpenCode as root.
    up: async ({ effects }) => {
      await sdk.SubContainer.withTemp(
        effects,
        { imageId: 'opencode' },
        sdk.Mounts.of().mountVolume({
          volumeId: 'main',
          subpath: null,
          mountpoint: homeDir,
          readonly: false,
        }),
        'chown-home',
        (sub) =>
          sub.execFail(['chown', '-R', `${runUser}:${runUser}`, homeDir], {
            user: 'root',
            timeout: null,
          }),
      )
    },
    down: IMPOSSIBLE,
  },
})
