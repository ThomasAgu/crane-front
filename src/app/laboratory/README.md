# Laboratorio

En el **Laboratorio** dibujás tu infraestructura y CRANE la pone en marcha con Docker. Cada elemento del diagrama es algo real: lo que conectás se conecta, y lo que separás queda separado.

---

## 1. Cómo empezar

Al entrar elegís una plantilla, un lienzo en blanco o una de tus aplicaciones.

![Selector de plantillas del Laboratorio](/docs/templates.png)

Para agregar elementos hacé **clic derecho** en el lienzo. Si lo hacés sobre un elemento, el nuevo queda conectado a él. Con un clic lo seleccionás y se abren sus opciones a la derecha.

---

## 2. Qué es cada elemento

### 📦 Aplicación
Hay una por diagrama. Le da el nombre a todo, define cuántas réplicas puede tener y sus **variables de entorno**, que reciben todos los servicios. Si un servicio define la misma variable, usa la suya.

### 🐳 Servicio
Un programa corriendo en su contenedor: una página web, una API o una base de datos. Necesita una **imagen**, que es el programa ya preparado para usar, como `nginx` o `mysql`.

En los ajustes avanzados podés cambiar:

* **Puertos:** `8080:80` abre el puerto 80 del servicio en `localhost:8080`. Solo hace falta para entrar desde tu computadora: entre servicios no se necesita.
* **Comando de inicio:** lo que ejecuta al arrancar. Imágenes como `node` o `python` lo necesitan; sin él se cierran enseguida.
* **Variables de entorno:** su configuración, como la contraseña de una base.
* **Scripts de arranque:** archivos tuyos, que aparecen en la carpeta `/app` del contenedor.
* **Recursos:** cuánta CPU y memoria puede usar.

### 🌐 Red
Los servicios de una misma red se encuentran **por su nombre**: si la base se llama `mysql`, la API se conecta a `mysql:3306`. Los que no comparten ninguna red no se ven. Un servicio puede estar en varias, y los que no tienen ninguna comparten una entre ellos.

> 💡 **Ejemplo:** poné la web y la API en una red, y la API y la base en otra. La web no puede llegar a la base aunque alguien la ataque.

### 💾 Volumen
Una carpeta que sobrevive al contenedor. Sin él, los datos se pierden cuando el contenedor se vuelve a crear. Las bases de datos siempre deberían tener uno.

---

## 3. Alertas

Una alerta es una condición que se revisa mientras la aplicación corre, escrita en PromQL. Cuando se cumple, puede hacer algo al activarse y otra cosa al resolverse:

* **Recuperar:** iniciar, reiniciar o detener la aplicación.
* **Volver a la última versión que funcionó:** si editaste la aplicación y empezó a fallar, recupera la configuración anterior.
* **Subir CPU y memoria:** le da un 50% más sin reiniciarla, hasta el máximo que definas en los ajustes avanzados de cada servicio.
* **Aislar:** la deja en marcha pero sin red, para que puedas mirar sus logs. Se reconecta desde el inicio.
* **Escalar:** sumar una réplica, hasta el máximo que definiste, o volver al mínimo. Para tener réplicas, los servicios no pueden usar un puerto fijo de la computadora: escribí `80` en lugar de `8080:80`.
* **Avisar:** mandarte una notificación a vos o a los administradores. También llega por email si CRANE tiene una cuenta configurada.

Las plantillas no se ejecutan, así que no guardan alertas.

---

## 4. Crear la aplicación

En **Configuración**, al apretar «Crear aplicación»:

1. CRANE revisa que no falte nada y que las imágenes existan en Docker Hub.
2. Convierte el diagrama en un archivo `docker-compose.yml`, el formato estándar para describir varios contenedores.
3. Docker descarga las imágenes y pone en marcha los servicios. La primera vez puede tardar varios minutos.
4. CRANE comprueba que sigan funcionando. Si alguno se cierra, te muestra sus últimos mensajes.

Con **«Ver docker-compose.yml»** podés leer ese archivo, copiarlo o descargarlo para usarlo sin CRANE.

---

## 5. Ejemplo: Node.js y MySQL

Un servicio de Node.js conectado a una base MySQL, con su volumen y una red en común:

![Diagrama con un servicio Node.js, una base de datos MySQL, un volumen y una red](/docs/appcreada.png)
