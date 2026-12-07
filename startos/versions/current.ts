import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { homeMount, homeDir, runUser } from '../utils'

export const current = VersionInfo.of({
  version: '2.4.1:3',
  releaseNotes: {
    en_US:
      "Initial release of OpenCode for StartOS. Sessions start in a persistent projects folder, with Git, Python, Node.js, and a C compiler built in, and tools the agent installs with npm, pip, or uv survive restarts. OpenCode runs as an unprivileged user. Install System Packages adds Debian packages that stay installed, and Set Up Git sets your commit name and email and gives you an SSH key for your git host. Connect Local Models uses the Ollama, vLLM, or llama.cpp service on this server, Configure Model Providers adds any other OpenAI-compatible endpoint, and Configure Provider CA trusts a private provider's certificate authority.",
    es_ES:
      'Primera versión de OpenCode para StartOS. Las sesiones empiezan en una carpeta de proyectos persistente, con Git, Python, Node.js y un compilador de C incluidos, y las herramientas que el agente instala con npm, pip o uv sobreviven a los reinicios. OpenCode se ejecuta como un usuario sin privilegios. Instalar paquetes del sistema añade paquetes de Debian que permanecen instalados, y Configurar Git establece el nombre y el correo de tus commits y te da una clave SSH para tu servidor git. Conectar modelos locales usa el servicio Ollama, vLLM o llama.cpp de este servidor, Configurar proveedores de modelos añade cualquier otro endpoint compatible con OpenAI y Configurar CA del proveedor confía en la autoridad de certificación de un proveedor privado.',
    de_DE:
      'Erstveröffentlichung von OpenCode für StartOS. Sitzungen beginnen in einem dauerhaften Projektordner, Git, Python, Node.js und ein C-Compiler sind enthalten, und Werkzeuge, die der Agent mit npm, pip oder uv installiert, überstehen Neustarts. OpenCode läuft als Benutzer ohne Root-Rechte. „Systempakete installieren“ fügt Debian-Pakete hinzu, die installiert bleiben, und „Git einrichten“ legt Namen und E-Mail für Ihre Commits fest und gibt Ihnen einen SSH-Schlüssel für Ihren Git-Host. „Lokale Modelle verbinden“ nutzt den Ollama-, vLLM- oder llama.cpp-Dienst auf diesem Server, „Modellanbieter konfigurieren“ fügt jeden anderen OpenAI-kompatiblen Endpunkt hinzu, und „Anbieter-CA konfigurieren“ vertraut der Zertifizierungsstelle eines privaten Anbieters.',
    pl_PL:
      'Pierwsze wydanie OpenCode dla StartOS. Sesje zaczynają się w trwałym folderze projektów, z wbudowanym Gitem, Pythonem, Node.js i kompilatorem C, a narzędzia instalowane przez agenta za pomocą npm, pip lub uv przetrwają ponowne uruchomienia. OpenCode działa jako użytkownik bez uprawnień administratora. Zainstaluj pakiety systemowe dodaje pakiety Debiana, które pozostają zainstalowane, a Skonfiguruj Git ustawia nazwę i e-mail Twoich commitów i daje Ci klucz SSH do Twojego serwera git. Połącz modele lokalne korzysta z usługi Ollama, vLLM lub llama.cpp na tym serwerze, Konfiguruj dostawców modeli dodaje dowolny inny punkt końcowy zgodny z OpenAI, a Konfiguracja CA dostawcy ufa urzędowi certyfikacji prywatnego dostawcy.',
    fr_FR:
      'Première version d’OpenCode pour StartOS. Les sessions démarrent dans un dossier de projets persistant, avec Git, Python, Node.js et un compilateur C inclus, et les outils que l’agent installe avec npm, pip ou uv survivent aux redémarrages. OpenCode s’exécute en tant qu’utilisateur sans privilèges. Installer des paquets système ajoute des paquets Debian qui restent installés, et Configurer Git définit le nom et l’e-mail de vos commits et vous fournit une clé SSH pour votre hébergeur git. Connecter des modèles locaux utilise le service Ollama, vLLM ou llama.cpp de ce serveur, Configurer les fournisseurs de modèles ajoute tout autre point d’accès compatible OpenAI, et Configurer l’autorité de certification fait confiance à l’autorité de certification d’un fournisseur privé.',
  },
  migrations: {
    // Releases up to 2.4.1:2 ran OpenCode as root.
    up: async ({ effects }) => {
      await sdk.SubContainer.withTemp(
        effects,
        { imageId: 'opencode' },
        homeMount,
        'chown-home',
        (sub) =>
          sub.execFail(['chown', '-R', `${runUser}:${runUser}`, homeDir], {
            user: 'root',
            cwd: '/',
            timeout: null,
          }),
      )
    },
    down: IMPOSSIBLE,
  },
})
