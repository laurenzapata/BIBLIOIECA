document.addEventListener('DOMContentLoaded', () => {
  const toast = document.getElementById('toast');

  // --- Funciones comunes y almacenamiento de datos ---
  // Inicializa los datos desde localStorage o con arrays vacíos si no existen
  let books = JSON.parse(localStorage.getItem('books')) || [];
  let users = JSON.parse(localStorage.getItem('users')) || [];
  let loans = JSON.parse(localStorage.getItem('loans')) || [];
  // Configuración del sitio, con valores por defecto
  let siteConfig = JSON.parse(localStorage.getItem('siteConfig')) || {
    title: 'BIBLIOIECA',
    maxLoanDays: 14,
    description: 'Nuestra biblioteca digital ofrece acceso a miles de libros y recursos educativos para estudiantes y académicos.',
    logo: 'https://storage.googleapis.com/workspace-0f70711f-8b4e-4d94-86g1-2a93ccde5887.png', // URL de imagen de ejemplo
    lastUpdate: new Date().toISOString() // Almacenar como ISO string para persistencia
  };

  // Convertir lastUpdate a objeto Date si es un string (para compatibilidad)
  // Esto es importante para poder usar métodos de Date como toLocaleDateString()
  if (typeof siteConfig.lastUpdate === 'string') {
    siteConfig.lastUpdate = new Date(siteConfig.lastUpdate);
  } else if (!(siteConfig.lastUpdate instanceof Date)) {
    siteConfig.lastUpdate = new Date(); // Fallback si no es Date ni string válido
  }


  // Función para guardar todos los datos en localStorage
  function saveAllData() {
    localStorage.setItem('books', JSON.stringify(books));
    localStorage.setItem('users', JSON.stringify(users));
    localStorage.setItem('loans', JSON.stringify(loans));
    // Guardar la fecha como string ISO para la persistencia
    const originalLastUpdate = siteConfig.lastUpdate; // Guardar referencia al objeto Date
    siteConfig.lastUpdate = siteConfig.lastUpdate.toISOString(); // Convertir a string para guardar
    localStorage.setItem('siteConfig', JSON.stringify(siteConfig));
    siteConfig.lastUpdate = originalLastUpdate; // Restaurar el objeto Date
  }

  // Función para mostrar mensajes de tostada (notificaciones)
  function showToast(message, duration = 3000) {
    if (!toast) {
        console.warn('Elemento "toast" no encontrado. La notificación no se mostrará.');
        return;
    }
    toast.textContent = message;
    // Reiniciar la animación
    toast.style.animation = 'none';
    void toast.offsetWidth; // Trigger reflow
    toast.style.animation = null;

    toast.classList.add('animate-slideFade');
    toast.style.opacity = '1';
    toast.style.pointerEvents = 'auto';

    setTimeout(() => {
      toast.classList.remove('animate-slideFade');
      toast.style.opacity = '0';
      toast.style.pointerEvents = 'none';
    }, duration);
  }

  // --- Lógica específica para cada página ---
  // Detecta en qué página estamos para inicializar solo lo necesario
  const currentPage = window.location.pathname.split('/').pop();

  switch (currentPage) {
    case 'panel.html':
    case '': // Para cuando se abre la URL raíz (e.g., http://localhost:8000/)
      initializePanel();
      break;
    case 'libros.html':
      initializeBookManagement();
      break;
    case 'usuarios.html':
      initializeUserManagement();
      break;
    case 'prestamos.html':
      initializeLoanManagement();
      break;
    default:
      console.log('Página no reconocida, no se inicializó ningún script específico.');
  }

  // --- Panel Principal Functions (Para panel.html) ---
  function initializePanel() {
    updatePanelMetrics();
    renderRecentActivity();
  }

  function updatePanelMetrics() {
    const metricUsuarios = document.getElementById('metric-usuarios');
    const metricLibros = document.getElementById('metric-libros');
    const metricPrestamosActivos = document.getElementById('metric-prestamos-activos');
    const metricPrestamosVencidos = document.getElementById('metric-prestamos-vencidos');

    // Asegurarse de que los elementos existan antes de intentar actualizar su contenido
    if (metricUsuarios) metricUsuarios.textContent = users.length;
    if (metricLibros) metricLibros.textContent = books.length;
    if (metricPrestamosActivos) metricPrestamosActivos.textContent = loans.filter(loan => loan.status === 'Activo').length;
    if (metricPrestamosVencidos) metricPrestamosVencidos.textContent = loans.filter(loan => loan.status === 'Activo' && new Date(loan.returnDate) < new Date()).length;
  }

  function renderRecentActivity() {
    const recentActivityList = document.getElementById('recentActivity');
    if (!recentActivityList) return; // Salir si el elemento no existe en esta página

    recentActivityList.innerHTML = ''; // Limpiar lista antes de renderizar

    // Recopilar todas las actividades relevantes
    const allActivities = [
      ...books.map(b => ({ type: 'Libro Añadido', description: `Nuevo libro: "${b.title}"`, timestamp: b.createdAt })),
      ...users.map(u => ({ type: 'Usuario Registrado', description: `Nuevo usuario: "${u.name}"`, timestamp: u.createdAt })),
      ...loans.map(l => ({ type: 'Préstamo Registrado', description: `Préstamo de "${books.find(b => b.id === l.bookId)?.title || 'N/A'}" a "${users.find(u => u.id === l.userId)?.name || 'N/A'}"`, timestamp: l.createdAt }))
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); // Ordenar por fecha descendente

    if (allActivities.length === 0) {
      recentActivityList.innerHTML = '<li class="p-4 text-center text-gray-500">No hay actividad reciente.</li>';
      return;
    }

    // Mostrar solo las 5 actividades más recientes
    allActivities.slice(0, 5).forEach(activity => {
      const li = document.createElement('li');
      li.className = 'p-4 flex items-center justify-between';
      li.innerHTML = `
        <div>
          <p class="font-semibold text-gray-900">${activity.type}</p>
          <p class="text-sm text-gray-600">${activity.description}</p>
        </div>
        <span class="text-xs text-gray-500">${new Date(activity.timestamp).toLocaleDateString()}</span>
      `;
      recentActivityList.appendChild(li);
    });
  }


  // --- Gestión de Libros Functions (Para libros.html) ---
  function initializeBookManagement() {
    // Referencias a elementos HTML para el modal de libros
    const openNewBookBtn = document.getElementById('openNewBookBtn');
    const bookModal = document.getElementById('bookModal');
    const closeBookModal = document.getElementById('closeBookModal');
    const cancelBookBtn = document.getElementById('cancelBookBtn');
    const bookForm = document.getElementById('bookForm');
    const librosTableBody = document.getElementById('librosTableBody');
    const bookModalTitle = document.getElementById('bookModalTitle');
    const bookImageInput = document.getElementById('bookImageInput');
    const previewBookImage = document.getElementById('previewBookImage');
    const bookImageDropArea = document.getElementById('bookImageDropArea');
    const selectImageBtn = document.getElementById('selectImageBtn');

    let editingBookId = null; // Para saber si estamos editando o creando
    let currentBookImage = ''; // Para almacenar la imagen en Base64

    // **IMPORTANTE:** Verificar si los elementos existen antes de añadir event listeners
    // Si alguno de estos elementos no existe en la página actual (libros.html),
    // el código JavaScript no intentará añadirle un listener y no causará errores.
    if (openNewBookBtn) {
      const closeModal = () => {
        bookModal.classList.add('hidden');
        bookModal.classList.remove('flex');
        bookForm.reset(); // Limpiar el formulario
        previewBookImage.classList.add('hidden');
        previewBookImage.src = '';
        editingBookId = null;
        currentBookImage = '';
      };

      // Evento para abrir el modal al hacer clic en "Nuevo Libro"
      openNewBookBtn.addEventListener('click', () => {
        bookModalTitle.textContent = 'Nuevo Libro'; // Establecer título
        bookModal.classList.remove('hidden');
        bookModal.classList.add('flex');
      });

      // Eventos para cerrar el modal
      closeBookModal.addEventListener('click', closeModal);
      cancelBookBtn.addEventListener('click', closeModal);
      bookModal.addEventListener('click', (e) => {
        // Cierra el modal si se hace clic fuera del contenido principal del modal
        if (e.target.id === 'modalBackdrop') {
          closeModal();
        }
      });

      // Evento para seleccionar imagen haciendo clic en el botón dentro del área de arrastre
      selectImageBtn.addEventListener('click', () => bookImageInput.click());

      // Previsualización de la imagen seleccionada
      bookImageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            previewBookImage.src = event.target.result;
            previewBookImage.classList.remove('hidden');
            currentBookImage = event.target.result; // Almacenar la imagen en Base64
          };
          reader.readAsDataURL(file); // Leer el archivo como URL de datos (Base64)
        }
      });

      // Funcionalidad de arrastrar y soltar (Drag and Drop) para la imagen
      bookImageDropArea.addEventListener('dragover', (e) => {
        e.preventDefault(); // Prevenir comportamiento por defecto
        bookImageDropArea.classList.add('border-blue-500', 'bg-blue-50'); // Efecto visual
      });

      bookImageDropArea.addEventListener('dragleave', () => {
        bookImageDropArea.classList.remove('border-blue-500', 'bg-blue-50'); // Quitar efecto visual
      });

      bookImageDropArea.addEventListener('drop', (e) => {
        e.preventDefault();
        bookImageDropArea.classList.remove('border-blue-500', 'bg-blue-50');
        const file = e.dataTransfer.files[0]; // Obtener el archivo soltado
        if (file && file.type.startsWith('image/')) {
          // Asignar el archivo al input y disparar el evento change para la previsualización
          bookImageInput.files = e.dataTransfer.files;
          bookImageInput.dispatchEvent(new Event('change'));
        } else {
          showToast('Por favor, arrastra un archivo de imagen válido.');
        }
      });


      // Evento para manejar el envío del formulario de libro
      bookForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Evitar el envío tradicional del formulario
        const formData = new FormData(bookForm); // Obtener datos del formulario
        const newBook = {
          title: formData.get('title'),
          author: formData.get('author'),
          publicationDate: formData.get('date'),
          status: formData.get('status'),
          description: formData.get('description'),
          image: currentBookImage, // Usar la imagen Base64 almacenada
          createdAt: new Date().toISOString() // Fecha de creación
        };

        if (editingBookId) {
          // Si estamos editando, encontrar y actualizar el libro existente
          const panel = books.findpanel(b => b.id === editingBookId);
          if (panel !== -1) {
            books[panel] = { ...books[panel], ...newBook };
            showToast('Libro actualizado exitosamente');
          }
        } else {
          // Si es un nuevo libro, asignarle un ID y añadirlo a la lista
          newBook.id = Date.now(); // ID único basado en el timestamp
          books.push(newBook);
          showToast('Libro añadido exitosamente');
        }
        saveAllData(); // Guardar los datos actualizados en localStorage
        renderBooks(); // Volver a renderizar la tabla
        closeModal(); // Cerrar el modal
      });

      // Función para renderizar la tabla de libros
      function renderBooks() {
        librosTableBody.innerHTML = ''; // Limpiar la tabla antes de renderizar
        if (books.length === 0) {
          librosTableBody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-gray-500">No hay libros registrados</td></tr>';
          return;
        }
        books.forEach(book => {
          const row = document.createElement('tr');
          row.className = 'hover:bg-gray-50';
          row.innerHTML = `
            <td class="p-3">
              ${book.image ? `<img src="${book.image}" alt="${book.title}" class="w-12 h-16 object-cover rounded shadow" />` : '<div class="w-12 h-16 bg-gray-200 flex items-center justify-center rounded text-xs text-gray-500">No Img</div>'}
            </td>
            <td class="p-3 font-semibold">${book.title}</td>
            <td class="p-3">${book.author}</td>
            <td class="p-3">${book.publicationDate || 'N/A'}</td>
            <td class="p-3">
              <span class="status-badge ${book.status === 'Disponible' ? 'bg-green-100 text-green-700' : book.status === 'Prestado' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}">
                ${book.status}
              </span>
            </td>
            <td class="p-3">
              <button class="edit-btn text-blue-600 hover:text-blue-800 mr-3" data-id="${book.id}">Editar</button>
              <button class="delete-btn text-red-600 hover:text-red-800" data-id="${book.id}">Eliminar</button>
            </td>
          `;
          librosTableBody.appendChild(row);
        });

        // Añadir event listeners a los botones de "Editar" después de que se renderizan
        document.querySelectorAll('.edit-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id); // Obtener ID del atributo data-id
            const book = books.find(b => b.id === id);
            if (book) {
              editingBookId = id;
              bookModalTitle.textContent = 'Editar Libro';
              // Rellenar el formulario con los datos del libro
              document.getElementById('bookTitle').value = book.title;
              document.getElementById('bookAuthor').value = book.author;
              document.getElementById('bookDate').value = book.publicationDate;
              document.getElementById('bookStatus').value = book.status;
              document.getElementById('bookDesc').value = book.description;
              if (book.image) {
                previewBookImage.src = book.image;
                previewBookImage.classList.remove('hidden');
                currentBookImage = book.image;
              } else {
                previewBookImage.classList.add('hidden');
                previewBookImage.src = '';
                currentBookImage = '';
              }
              bookModal.classList.remove('hidden');
              bookModal.classList.add('flex');
            }
          });
        });

        // Añadir event listeners a los botones de "Eliminar"
        document.querySelectorAll('.delete-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id);
            if (confirm('¿Estás seguro de que quieres eliminar este libro?')) {
              books = books.filter(b => b.id !== id); // Filtrar el libro a eliminar
              saveAllData();
              renderBooks(); // Volver a renderizar la tabla
              showToast('Libro eliminado');
            }
          });
        });
      }

      // Llamar a renderBooks() al inicializar para mostrar los libros existentes
      renderBooks();
    }
  }

  // --- Gestión de Usuarios Functions (Para usuarios.html) ---
  function initializeUserManagement() {
    const openNewUserBtn = document.getElementById('openNewUserBtn');
    const userModal = document.getElementById('userModal');
    const closeUserModal = document.getElementById('closeUserModal');
    const cancelUserBtn = document.getElementById('cancelUserBtn');
    const userForm = document.getElementById('userForm');
    const usuariosTableBody = document.getElementById('usuariosTableBody');
    const userModalTitle = document.getElementById('userModalTitle');

    let editingUserId = null;

    if (openNewUserBtn) {
      const closeModal = () => {
        userModal.classList.add('hidden');
        userModal.classList.remove('flex');
        userForm.reset();
        editingUserId = null;
      };

      openNewUserBtn.addEventListener('click', () => {
        userModalTitle.textContent = 'Añadir Usuario';
        userModal.classList.remove('hidden');
        userModal.classList.add('flex');
      });

      closeUserModal.addEventListener('click', closeModal);
      cancelUserBtn.addEventListener('click', closeModal);
      userModal.addEventListener('click', (e) => {
        if (e.target.id === 'modalBackdropUser') {
          closeModal();
        }
      });

      userForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(userForm);
        const newUser = {
          name: formData.get('name'),
          email: formData.get('email'),
          role: formData.get('role'),
          createdAt: new Date().toISOString()
        };

        if (editingUserId) {
          const panel = users.findpanel(u => u.id === editingUserId);
          if (panel !== -1) {
            users[panel] = { ...users[panel], ...newUser };
            showToast('Usuario actualizado exitosamente');
          }
        } else {
          newUser.id = Date.now();
          users.push(newUser);
          showToast('Usuario añadido exitosamente');
        }
        saveAllData();
        renderUsers();
        closeModal();
      });

      function renderUsers() {
        usuariosTableBody.innerHTML = '';
        if (users.length === 0) {
          usuariosTableBody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-gray-500">No hay usuarios registrados</td></tr>';
          return;
        }
        users.forEach(user => {
          const row = document.createElement('tr');
          row.className = 'hover:bg-gray-50';
          row.innerHTML = `
            <td class="p-3 font-semibold">${user.name}</td>
            <td class="p-3">${user.email}</td>
            <td class="p-3">
              <span class="status-badge ${user.role === 'Administrador' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}">
                ${user.role}
              </span>
            </td>
            <td class="p-3">${new Date(user.createdAt).toLocaleDateString()}</td>
            <td class="p-3">
              <button class="edit-user-btn text-blue-600 hover:text-blue-800 mr-3" data-id="${user.id}">Editar</button>
              <button class="delete-user-btn text-red-600 hover:text-red-800" data-id="${user.id}">Eliminar</button>
            </td>
          `;
          usuariosTableBody.appendChild(row);
        });

        document.querySelectorAll('.edit-user-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id);
            const user = users.find(u => u.id === id);
            if (user) {
              editingUserId = id;
              userModalTitle.textContent = 'Editar Usuario';
              document.getElementById('userName').value = user.name;
              document.getElementById('userEmail').value = user.email;
              document.getElementById('userRole').value = user.role;
              userModal.classList.remove('hidden');
              userModal.classList.add('flex');
            }
          });
        });

        document.querySelectorAll('.delete-user-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id);
            if (confirm('¿Estás seguro de que quieres eliminar a este usuario?')) {
              users = users.filter(u => u.id !== id);
              saveAllData();
              renderUsers();
              showToast('Usuario eliminado');
            }
          });
        });
      }

      renderUsers();
    }
  }

  // --- Gestión de Préstamos Functions (Para prestamos.html) ---
  function initializeLoanManagement() {
    const openNewPrestamoBtn = document.getElementById('openNewPrestamoBtn');
    const prestamoModal = document.getElementById('prestamoModal');
    const closePrestamoModal = document.getElementById('closePrestamoModal');
    const cancelPrestamoBtn = document.getElementById('cancelPrestamoBtn');
    const prestamoForm = document.getElementById('prestamoForm');
    const prestamosTableBody = document.getElementById('prestamosTableBody');
    const prestamoModalTitle = document.getElementById('prestamoModalTitle');
    const prestamoUsuarioSelect = document.getElementById('prestamoUsuario');
    const prestamoLibroSelect = document.getElementById('prestamoLibro');

    let editingLoanId = null;

    if (openNewPrestamoBtn) {
      const closeModal = () => {
        prestamoModal.classList.add('hidden');
        prestamoModal.classList.remove('flex');
        prestamoForm.reset();
        editingLoanId = null;
      };

      openNewPrestamoBtn.addEventListener('click', () => {
        prestamoModalTitle.textContent = 'Nuevo Préstamo';
        populateLoanDropdowns(); // Llenar selectores de usuario y libro
        prestamoModal.classList.remove('hidden');
        prestamoModal.classList.add('flex');
        // Establecer fechas por defecto para el nuevo préstamo
        const today = new Date();
        const returnDate = new Date();
        returnDate.setDate(today.getDate() + siteConfig.maxLoanDays); // Usar días máximos de config
        document.getElementById('prestamoFecha').value = today.toISOString().split('T')[0];
        document.getElementById('prestamoFechaDevolucion').value = returnDate.toISOString().split('T')[0];
      });

      closePrestamoModal.addEventListener('click', closeModal);
      cancelPrestamoBtn.addEventListener('click', closeModal);
      prestamoModal.addEventListener('click', (e) => {
        if (e.target.id === 'modalBackdropPrestamo') {
          closeModal();
        }
      });

      // Función para llenar los selectores de usuarios y libros
      function populateLoanDropdowns() {
        prestamoUsuarioSelect.innerHTML = '<option value="">Seleccione un usuario</option>';
        users.forEach(user => {
          const option = document.createElement('option');
          option.value = user.id;
          option.textContent = user.name;
          prestamoUsuarioSelect.appendChild(option);
        });

        prestamoLibroSelect.innerHTML = '<option value="">Seleccione un libro</option>';
        // Solo mostrar libros disponibles
        books.filter(book => book.status === 'Disponible').forEach(book => {
          const option = document.createElement('option');
          option.value = book.id;
          option.textContent = book.title;
          prestamoLibroSelect.appendChild(option);
        });
      }

      prestamoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(prestamoForm);
        const newLoan = {
          userId: Number(formData.get('usuario')),
          bookId: Number(formData.get('libro')),
          loanDate: formData.get('fechaPrestamo'),
          returnDate: formData.get('fechaDevolucion'),
          status: formData.get('estado'),
          createdAt: new Date().toISOString()
        };

        const loanedBook = books.find(b => b.id === newLoan.bookId);
        const loaningUser = users.find(u => u.id === newLoan.userId);

        if (!loaningUser || !loanedBook) {
          showToast('Error: Usuario o libro no encontrado.');
          return;
        }

        if (editingLoanId) {
          const panel = loans.findpanel(l => l.id === editingLoanId);
          if (panel !== -1) {
            // Lógica para actualizar el estado del libro al cambiar el estado del préstamo
            if (loans[panel].status === 'Activo' && newLoan.status === 'Finalizado') {
              // Si el préstamo se finaliza, el libro vuelve a estar disponible
              const bookToUpdate = books.find(b => b.id === loans[panel].bookId);
              if (bookToUpdate) bookToUpdate.status = 'Disponible';
            } else if (loans[panel].status === 'Finalizado' && newLoan.status === 'Activo') {
              // Si un préstamo finalizado se reactiva, el libro pasa a estar prestado
              const bookToUpdate = books.find(b => b.id === loans[panel].bookId);
              if (bookToUpdate) bookToUpdate.status = 'Prestado';
            }
            loans[panel] = { ...loans[panel], ...newLoan };
            showToast('Préstamo actualizado exitosamente');
          }
        } else {
          newLoan.id = Date.now();
          loans.push(newLoan);
          // Al crear un nuevo préstamo, el libro pasa a estar "Prestado"
          if (loanedBook) {
            loanedBook.status = 'Prestado';
          }
          showToast('Préstamo añadido exitosamente');
        }
        saveAllData();
        renderLoans();
        closeModal();
      });

      function renderLoans() {
        prestamosTableBody.innerHTML = '';
        if (loans.length === 0) {
          prestamosTableBody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-gray-500">No hay préstamos registrados</td></tr>';
          return;
        }
        loans.forEach(loan => {
          const user = users.find(u => u.id === loan.userId);
          const book = books.find(b => b.id === loan.bookId);

          const row = document.createElement('tr');
          row.className = 'hover:bg-gray-50';
          row.innerHTML = `
            <td class="p-3 font-semibold">${user ? user.name : 'Usuario Desconocido'}</td>
            <td class="p-3">${book ? book.title : 'Libro Desconocido'}</td>
            <td class="p-3">${loan.loanDate}</td>
            <td class="p-3">${loan.returnDate}</td>
            <td class="p-3">
              <span class="status-badge ${loan.status === 'Activo' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}">
                ${loan.status}
              </span>
            </td>
            <td class="p-3">
              <button class="edit-loan-btn text-blue-600 hover:text-blue-800 mr-3" data-id="${loan.id}">Editar</button>
              <button class="delete-loan-btn text-red-600 hover:text-red-800" data-id="${loan.id}">Eliminar</button>
            </td>
          `;
          prestamosTableBody.appendChild(row);
        });

        document.querySelectorAll('.edit-loan-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id);
            const loan = loans.find(l => l.id === id);
            if (loan) {
              editingLoanId = id;
              prestamoModalTitle.textContent = 'Editar Préstamo';
              populateLoanDropdowns(); // Recargar opciones por si algún libro cambió de estado
              document.getElementById('prestamoUsuario').value = loan.userId;
              document.getElementById('prestamoLibro').value = loan.bookId;
              document.getElementById('prestamoFecha').value = loan.loanDate;
              document.getElementById('prestamoFechaDevolucion').value = loan.returnDate;
              document.getElementById('prestamoEstado').value = loan.status;
              prestamoModal.classList.remove('hidden');
              prestamoModal.classList.add('flex');
            }
          });
        });

        document.querySelectorAll('.delete-loan-btn').forEach(button => {
          button.addEventListener('click', (e) => {
            const id = Number(e.target.dataset.id);
            if (confirm('¿Estás seguro de que quieres eliminar este préstamo?')) {
              const loanToDelete = loans.find(l => l.id === id);
              if (loanToDelete && loanToDelete.status === 'Activo') {
                  // Si el préstamo activo se elimina, el libro asociado vuelve a estar disponible
                  const associatedBook = books.find(b => b.id === loanToDelete.bookId);
                  if (associatedBook) associatedBook.status = 'Disponible';
              }
              loans = loans.filter(l => l.id !== id);
              saveAllData();
              renderLoans();
              showToast('Préstamo eliminado');
            }
          });
        });
      }

      renderLoans();
    }
  }

  // --- Funcionalidad de Cerrar Sesión (simulación) ---
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) { // Verificar si el botón existe en la página actual
    logoutBtn.addEventListener('click', () => {
      if (confirm('¿Deseas cerrar sesión?')) {
        alert('Sesión cerrada (simulado)');
        // En un proyecto real, aquí limpiarías la sesión del usuario (ej. token, cookies)
        // y redirigirías a la página de inicio de sesión:
        // window.location.href = 'login.html';
      }
    });
  }

  // --- Datos de prueba para demostración (eliminar en producción) ---
  // Esta función solo se ejecuta si los arrays están vacíos, para poblar con datos de ejemplo
  function generateDummyData() {
    if (books.length === 0) {
      books.push({
        id: 1,
        title: 'Cien años de soledad',
        author: 'Gabriel García Márquez',
        publicationDate: 1967,
        status: 'Disponible',
        description: 'Obra maestra de la literatura latinoamericana.',
        image: 'https://images.cdn1.buscalibre.com/fit-in/360x360/f0/59/f059c362a7587747e4c9f1d07c082717.jpg',
        createdAt: new Date('2024-07-01T10:00:00Z').toISOString()
      }, {
        id: 2,
        title: 'Don Quijote de la Mancha',
        author: 'Miguel de Cervantes',
        publicationDate: 1605,
        status: 'Disponible',
        description: 'Clásico de la literatura española.',
        image: 'https://images.cdn2.buscalibre.com/fit-in/360x360/1a/07/1a0709d3b1e3263004a79624597b8332.jpg',
        createdAt: new Date('2024-07-05T11:30:00Z').toISOString()
      }, {
        id: 3,
        title: 'El Principito',
        author: 'Antoine de Saint-Exupéry',
        publicationDate: 1943,
        status: 'Prestado',
        description: 'Un cuento poético e ilustrado.',
        image: 'https://images.cdn1.buscalibre.com/fit-in/360x360/46/70/46700c2f6d2e6129528d227092ce4410.jpg',
        createdAt: new Date('2024-07-10T14:00:00Z').toISOString()
      });
    }

    if (users.length === 0) {
      users.push({
        id: 101,
        name: 'Ana García',
        email: 'ana.garcia@example.com',
        role: 'Estudiante',
        createdAt: new Date('2024-06-25T09:00:00Z').toISOString()
      }, {
        id: 102,
        name: 'Pedro López',
        email: 'pedro.lopez@example.com',
        role: 'Estudiante',
        createdAt: new Date('2024-07-02T16:00:00Z').toISOString()
      }, {
        id: 103,
        name: 'Maria Fernández',
        email: 'maria.fernandez@example.com',
        role: 'Administrador',
        createdAt: new Date('2024-07-15T08:00:00Z').toISOString()
      });
    }

    if (loans.length === 0) {
      loans.push({
        id: 1001,
        userId: 101,
        bookId: 3, // El Principito
        loanDate: '2024-07-20',
        returnDate: '2024-08-03', // Fecha de devolución en el futuro
        status: 'Activo',
        createdAt: new Date('2024-07-20T09:00:00Z').toISOString()
      },
      {
        id: 1002,
        userId: 102,
        bookId: 1, // Cien años de soledad
        loanDate: '2024-07-10',
        returnDate: '2024-07-24', // Fecha de devolución en el pasado (vencido)
        status: 'Activo', // Estado inicial
        createdAt: new Date('2024-07-10T10:00:00Z').toISOString()
      });
      // Asegurarse de que el estado del libro 1 se actualice a 'Prestado'
      const book1 = books.find(b => b.id === 1);
      if (book1) book1.status = 'Prestado';
    }
    saveAllData(); // Guardar los datos de prueba
  }
  generateDummyData(); // Llamar para generar datos de prueba al cargar la primera vez

  // Marcar el enlace activo en la barra lateral según la página actual
  const sidebarLinks = document.querySelectorAll('#sidebar a');
  sidebarLinks.forEach(link => {
    // Usa `link.getAttribute('href')` para obtener el valor del atributo href
    // y `includes(currentPage)` para comparar con el nombre del archivo actual
    if (link.getAttribute('href').includes(currentPage)) {
      link.querySelector('div').classList.add('bg-blue-100', 'text-blue-600');
      // Asegúrate de que el SVG también se coloree si es parte del diseño activo
      const svg = link.querySelector('svg');
      if (svg) {
          svg.classList.remove('text-gray-600', 'group-hover:text-blue-600');
          svg.classList.add('text-blue-600', 'group-active:text-blue-700'); // Mantener la clase de color activo
      }
    } else {
      // Remover clases de activo si no es la página actual
      link.querySelector('div').classList.remove('bg-blue-100', 'text-blue-600');
      const svg = link.querySelector('svg');
      if (svg) {
          svg.classList.remove('text-blue-600', 'group-active:text-blue-700');
          svg.classList.add('text-gray-600', 'group-hover:text-blue-600'); // Restaurar clases de color por defecto/hover
      }
    }
  });
});