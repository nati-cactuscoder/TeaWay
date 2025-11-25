// Импорт необходимых модулей Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js";
import { getDatabase, ref, get, set, update, remove, push, onValue } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-database.js";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-storage.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.6.0/firebase-auth.js";

// Конфигурация Firebase
const firebaseConfig = {
    apiKey: "AIzaSyA2EUDL-VTQEf788r4z5iVhSNklEABLVto",
    authDomain: "websitetea-22a60.firebaseapp.com",
    databaseURL: "https://websitetea-22a60-default-rtdb.firebaseio.com",
    projectId: "websitetea-22a60",
    storageBucket: "websitetea-22a60.appspot.com",
    messagingSenderId: "1097751103550",
    appId: "1:1097751103550:web:cc18eca2909d6e868a296f",
    measurementId: "G-1HFKJ0QQ1M"
};

// Инициализация Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const storage = getStorage(app);
const auth = getAuth(app);

// Константы для пагинации
const ARTICLES_PER_PAGE = 10;
const NEWS_PER_PAGE = 6;

// Глобальные переменные состояния
let currentArticlesPage = 1;
let currentNewsPage = 1;
let allArticles = [];
let filteredArticles = [];
let allNews = [];

// ==================== АУТЕНТИФИКАЦИЯ ====================
/**
 * Проверка авторизации администратора
 */
function checkAdminAuth() {
    onAuthStateChanged(auth, (user) => {
        if (!user) {
            redirectToAuth();
        } else {
            verifyAdminStatus(user.uid);
        }
    });
}

/**
 * Перенаправление на страницу авторизации
 */
function redirectToAuth() {
    window.location.href = 'authorization.html';
}

/**
 * Проверка статуса администратора
 * @param {string} userId - ID пользователя
 */
function verifyAdminStatus(userId) {
    const userRef = ref(database, `Authorization/${userId}`);
    get(userRef).then((snapshot) => {
        const userData = snapshot.val();
        if (!userData || !userData.isAdmin) {
            signOutUser();
        } else {
            initializeAdminDashboard();
        }
    }).catch(handleAuthError);
}

/**
 * Выход пользователя из системы
 */
function signOutUser() {
    signOut(auth).then(redirectToAuth).catch(handleAuthError);
}

/**
 * Инициализация админ-панели
 */
function initializeAdminDashboard() {
    loadUsers();
    loadArticles();
    loadActiveNotifications();
    loadNews();
    setupEventListeners();
}

/**
 * Обработка ошибок аутентификации
 * @param {Error} error - Ошибка
 */
function handleAuthError(error) {
    console.error('Ошибка аутентификации:', error);
    showError('Ошибка доступа. Пожалуйста, войдите снова.');
    redirectToAuth();
}

// ==================== РАБОТА С ПОЛЬЗОВАТЕЛЯМИ ====================
/**
 * Загрузка списка пользователей
 */
async function loadUsers() {
    try {
        const snapshot = await get(ref(database, 'Authorization'));
        const users = snapshot.val();
        
        const tbody = document.getElementById('usersTableBody');
        tbody.innerHTML = '';
        
        if (!users) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">Пользователей не найдено</td></tr>';
            return;
        }
        
        for (const [id, user] of Object.entries(users)) {
            const row = document.createElement('tr');
            
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-[#004225] dark:text-[#e0e0d0]">${id}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-[#004225] dark:text-[#e0e0d0]">${user.Login || 'Нет данных'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-[#004225] dark:text-[#e0e0d0]">
                    ${user.isBlocked ? '<span class="text-red-600 dark:text-red-400">Заблокирован</span>' : '<span class="text-green-600 dark:text-green-400">Активен</span>'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button data-user-id="${id}" class="action-btn guide-btn text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">Открыть</button>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                    <button data-user-id="${id}" class="action-btn message-btn text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300">Сообщение</button>
                    ${user.isBlocked ? 
                        `<button data-user-id="${id}" class="action-btn unblock-btn text-green-600 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300">Разблокировать</button>` : 
                        `<button data-user-id="${id}" class="action-btn block-btn text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300">Блокировка</button>`}
                </td>
            `;
            
            tbody.appendChild(row);
        }
        
        // Добавление обработчиков событий для кнопок пользователей
        setupUserActionHandlers();
        
    } catch (error) {
        console.error('Ошибка при загрузке пользователей:', error);
        showError('Не удалось загрузить данные пользователей');
    }
}

/**
 * Настройка обработчиков событий для действий с пользователями
 */
function setupUserActionHandlers() {
    // Обработчики для кнопок блокировки/разблокировки
    document.querySelectorAll('.block-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleUserBlock(btn.dataset.userId, true));
    });
    
    document.querySelectorAll('.unblock-btn').forEach(btn => {
        btn.addEventListener('click', () => toggleUserBlock(btn.dataset.userId, false));
    });
    
    // Обработчики для других кнопок
    document.querySelectorAll('.guide-btn').forEach(btn => {
        btn.addEventListener('click', () => viewUserProfile(btn.dataset.userId));
    });
    
    document.querySelectorAll('.message-btn').forEach(btn => {
        btn.addEventListener('click', () => sendMessageToUser(btn.dataset.userId));
    });
}

/**
 * Блокировка/разблокировка пользователя
 * @param {string} userId - ID пользователя
 * @param {boolean} block - Блокировать или разблокировать
 */
async function toggleUserBlock(userId, block) {
    try {
        await update(ref(database, `Authorization/${userId}`), {
            isBlocked: block
        });
        
        showSuccess(`Пользователь успешно ${block ? 'заблокирован' : 'разблокирован'}`);
        loadUsers();
    } catch (error) {
        console.error('Ошибка при изменении статуса пользователя:', error);
        showError(`Не удалось ${block ? 'заблокировать' : 'разблокировать'} пользователя`);
    }
}

// ==================== РАБОТА СО СТАТЬЯМИ ====================
/**
 * Загрузка статей
 */
async function loadArticles() {
    try {
        const snapshot = await get(ref(database, 'TeaArticles'));
        const articlesData = snapshot.val();
        
        if (!articlesData) {
            allArticles = [];
            renderArticlesTable();
            return;
        }
        
        allArticles = Object.entries(articlesData).map(([id, article]) => ({
            id,
            ...article,
            createdAt: new Date(article.createdAt).getTime()
        })).sort((a, b) => b.createdAt - a.createdAt);
        
        filterArticles();
        
    } catch (error) {
        console.error('Ошибка при загрузке статей:', error);
        showError('Не удалось загрузить статьи');
    }
}

/**
 * Фильтрация статей
 */
function filterArticles() {
    const searchTerm = document.getElementById('articleSearch').value.toLowerCase();
    
    filteredArticles = allArticles.filter(article => 
        article.title.toLowerCase().includes(searchTerm) || 
        article.content.toLowerCase().includes(searchTerm)
    );
    
    currentArticlesPage = 1;
    renderArticlesTable();
}

/**
 * Отображение таблицы статей
 */
function renderArticlesTable() {
    const startIndex = (currentArticlesPage - 1) * ARTICLES_PER_PAGE;
    const paginatedArticles = filteredArticles.slice(startIndex, startIndex + ARTICLES_PER_PAGE);
    
    const tbody = document.getElementById('articlesTableBody');
    tbody.innerHTML = '';
    
    if (paginatedArticles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4">Статьи не найдены</td></tr>';
        return;
    }
    
    paginatedArticles.forEach(article => {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm text-[#004225] dark:text-[#e0e0d0]">${article.id}</td>
            <td class="px-6 py-4 text-sm text-[#004225] dark:text-[#e0e0d0]">${article.title || 'Без названия'}</td>
            <td class="px-6 py-4 text-sm text-[#004225] dark:text-[#e0e0d0]">${new Date(article.createdAt).toLocaleDateString()}</td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                <button data-article-id="${article.id}" class="edit-article-btn text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300">Редактировать</button>
                <button data-article-id="${article.id}" class="delete-article-btn text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300">Удалить</button>
            </td>
        `;
        
        tbody.appendChild(row);
    });
    
    renderArticlesPagination();
    setupArticleActionHandlers();
}

/**
 * Настройка обработчиков событий для статей
 */
function setupArticleActionHandlers() {
    document.querySelectorAll('.edit-article-btn').forEach(btn => {
        btn.addEventListener('click', () => editArticle(btn.dataset.articleId));
    });
    
    document.querySelectorAll('.delete-article-btn').forEach(btn => {
        btn.addEventListener('click', () => confirmDeleteArticle(btn.dataset.articleId));
    });
}

/**
 * Отображение пагинации для статей
 */
function renderArticlesPagination() {
    const totalPages = Math.ceil(filteredArticles.length / ARTICLES_PER_PAGE);
    const paginationContainer = document.getElementById('articlesPagination');
    
    if (totalPages <= 1) {
        paginationContainer.innerHTML = '';
        return;
    }
    
    let paginationHTML = `
        <button ${currentArticlesPage === 1 ? 'disabled' : ''} 
                class="px-3 py-1 rounded-md ${currentArticlesPage === 1 ? 'bg-gray-200 cursor-not-allowed' : 'bg-blue-500 text-white hover:bg-blue-600'}">
            Предыдущая
        </button>
    `;
    
    for (let i = 1; i <= totalPages; i++) {
        paginationHTML += `
            <button ${currentArticlesPage === i ? 'disabled' : ''} 
                    class="px-3 py-1 rounded-md ${currentArticlesPage === i ? 'bg-blue-700 text-white cursor-default' : 'bg-blue-500 text-white hover:bg-blue-600'}">
                ${i}
            </button>
        `;
    }
    
    paginationHTML += `
        <button ${currentArticlesPage === totalPages ? 'disabled' : ''} 
                class="px-3 py-1 rounded-md ${currentArticlesPage === totalPages ? 'bg-gray-200 cursor-not-allowed' : 'bg-blue-500 text-white hover:bg-blue-600'}">
            Следующая
        </button>
    `;
    
    paginationContainer.innerHTML = paginationHTML;
    
    // Обработчики событий для кнопок пагинации
    const buttons = paginationContainer.querySelectorAll('button');
    buttons.forEach((button, index) => {
        if (index === 0) {
            button.addEventListener('click', () => {
                if (currentArticlesPage > 1) {
                    currentArticlesPage--;
                    renderArticlesTable();
                }
            });
        } else if (index === buttons.length - 1) {
            button.addEventListener('click', () => {
                if (currentArticlesPage < totalPages) {
                    currentArticlesPage++;
                    renderArticlesTable();
                }
            });
        } else {
            button.addEventListener('click', () => {
                currentArticlesPage = index;
                renderArticlesTable();
            });
        }
    });
}

// ==================== РАБОТА С УВЕДОМЛЕНИЯМИ ====================
/**
 * Загрузка активных уведомлений
 */
async function loadActiveNotifications() {
    try {
        const snapshot = await get(ref(database, 'globalNotification'));
        const notification = snapshot.val();
        
        const activeNotifications = document.getElementById('activeNotifications');
        activeNotifications.innerHTML = '';
        
        if (notification) {
            const now = new Date().getTime();
            const startTime = notification.startTime || 0;
            const endTime = notification.endTime || Infinity;
            
            if (now >= startTime && now <= endTime) {
                const notificationElement = document.createElement('div');
                notificationElement.className = 'bg-[#c0e0c0] dark:bg-[#003020] p-4 rounded-lg mb-4';
                notificationElement.innerHTML = `
                    <h3 class="text-lg font-semibold text-[#004225] dark:text-[#e0e0d0] mb-2">Глобальное уведомление</h3>
                    <p class="text-[#004225] dark:text-[#e0e0d0] mb-3">${notification.message}</p>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-[#004225] dark:text-[#e0e0d0]">
                        ${startTime ? `<div><span class="font-medium">Начало:</span> ${formatDateTime(startTime)}</div>` : ''}
                        ${endTime ? `<div><span class="font-medium">Конец:</span> ${formatDateTime(endTime)}</div>` : ''}
                    </div>
                    <div class="mt-3 flex justify-end">
                        <button data-notification-id="${notification.timestamp}" 
                                class="px-3 py-1 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded-md hover:bg-red-200 dark:hover:bg-red-800 transition delete-notification-btn">
                            Удалить
                        </button>
                    </div>
                `;
                
                activeNotifications.appendChild(notificationElement);
                
                document.querySelector('.delete-notification-btn').addEventListener('click', (e) => {
                    deleteNotification(e.target.getAttribute('data-notification-id'));
                });
            }
        }
        
        if (activeNotifications.children.length === 0) {
            activeNotifications.innerHTML = '<div class="text-center text-[#004225] dark:text-[#e0e0d0] py-4">Активных уведомлений нет</div>';
        }
    } catch (error) {
        console.error('Ошибка при загрузке уведомлений:', error);
    }
}

/**
 * Сохранение нового уведомления
 */
async function saveNotification() {
    try {
        const message = document.getElementById('notificationMessage').value.trim();
        const startTime = document.getElementById('notificationStart').value;
        const endTime = document.getElementById('notificationEnd').value;
        
        if (!message) {
            showError('Пожалуйста, введите текст уведомления');
            return;
        }
        
        const notificationData = {
            message,
            timestamp: new Date().getTime()
        };
        
        if (startTime) {
            notificationData.startTime = new Date(startTime).getTime();
        }
        
        if (endTime) {
            notificationData.endTime = new Date(endTime).getTime();
        }
        
        await set(ref(database, 'globalNotification'), notificationData);
        
        showSuccess('Уведомление успешно сохранено');
        loadActiveNotifications();
        
        // Очистка формы
        document.getElementById('notificationMessage').value = '';
        document.getElementById('notificationStart').value = '';
        document.getElementById('notificationEnd').value = '';
        
    } catch (error) {
        console.error('Ошибка при сохранении уведомления:', error);
        showError('Не удалось сохранить уведомление');
    }
}

/**
 * Удаление уведомления
 * @param {string} notificationId - ID уведомления
 */
async function deleteNotification(notificationId) {
    try {
        await remove(ref(database, 'globalNotification'));
        showSuccess('Уведомление успешно удалено');
        loadActiveNotifications();
    } catch (error) {
        console.error('Ошибка при удалении уведомления:', error);
        showError('Не удалось удалить уведомление');
    }
}

// ==================== РАБОТА С НОВОСТЯМИ ====================
async function loadNews() {
    try {
        console.log("Загрузка новостей...");
        const snapshot = await get(ref(database, 'News'));
        const newsData = snapshot.val();
        
        console.log("Полученные данные:", newsData); // Отладка
        
        if (!newsData) {
            allNews = [];
            console.log("Новостей в базе нет");
            renderNews();
            return;
        }
        
        // Преобразуем объект в массив и добавляем ID
        allNews = Object.keys(newsData).map(key => ({
            id: key,
            ...newsData[key]
        })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        
        console.log("Обработанные новости:", allNews); // Отладка
        renderNews();
    } catch (error) {
        console.error('Ошибка загрузки новостей:', error);
        showError('Не удалось загрузить новости');
    }
}

function renderNews() {
    const newsContainer = document.getElementById('newsContainer');
    if (!newsContainer) {
        console.error("Контейнер новостей не найден!");
        return;
    }

    newsContainer.innerHTML = '';

    if (allNews.length === 0) {
        newsContainer.innerHTML = '<div class="text-center py-4">Новостей пока нет</div>';
        return;
    }

    allNews.forEach(news => {
        const newsElement = document.createElement('div');
        newsElement.className = 'news-item bg-white dark:bg-gray-800 p-4 rounded-lg shadow mb-4';
        
        // Формируем URL изображения
        let imageHtml = '';
        if (news.ID_Image) {
            const imageUrl = news.imageUrl || 
                           `https://firebasestorage.googleapis.com/v0/b/${firebaseConfig.storageBucket}/o/news_images%2F${encodeURIComponent(news.ID_Image)}?alt=media`;
            imageHtml = `
                <div class="news-image-container mb-3">
                    <img src="${imageUrl}" 
                         alt="${news.Heading || 'Изображение новости'}" 
                         class="w-full h-48 object-cover rounded-lg">
                </div>
            `;
        }

        newsElement.innerHTML = `
            <div class="news-header flex justify-between items-start mb-2">
                <h3 class="text-xl font-bold text-[#004225] dark:text-[#e0e0d0]">${news.Heading || 'Без названия'}</h3>
                <span class="text-sm text-gray-500">${formatDate(news.Date)}</span>
            </div>
            ${imageHtml}
            <div class="news-content text-gray-700 dark:text-gray-300 mb-4">
                ${news.Content || 'Нет содержимого'}
            </div>
            <div class="news-actions flex justify-end space-x-2">
                <button data-id="${news.id}" 
                        class="edit-btn px-3 py-1 bg-blue-500 text-white rounded text-sm">
                    Редактировать
                </button>
                <button data-id="${news.id}" 
                        class="delete-btn px-3 py-1 bg-red-500 text-white rounded text-sm">
                    Удалить
                </button>
            </div>
        `;
        
        newsContainer.appendChild(newsElement);
    });

    // Назначаем обработчики событий
    setupNewsActionHandlers();
}

function setupNewsActionHandlers() {
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => editNews(btn.dataset.id));
    });
    
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', () => confirmDeleteNews(btn.dataset.id));
    });
}

async function addNews() {
    try {
        const heading = document.getElementById('newsHeading').value.trim();
        const content = document.getElementById('newsContent').value.trim();
        const date = document.getElementById('newsDate').value;
        const imageFile = document.getElementById('newsImage').files[0];

        if (!heading || !content || !date) {
            throw new Error('Заполните все обязательные поля');
        }

        const newsData = {
            Heading: heading,
            Content: content,
            Date: date,
            createdAt: new Date().getTime()
        };

        // Загрузка изображения
        if (imageFile) {
            const imageName = `news_${Date.now()}_${imageFile.name.replace(/\s+/g, '_')}`;
            const imageRef = storageRef(storage, `news_images/${imageName}`);
            
            // Показываем индикатор загрузки
            showLoading('Загрузка изображения...');
            
            await uploadBytes(imageRef, imageFile);
            const imageUrl = await getDownloadURL(imageRef);
            
            newsData.ID_Image = imageName;
            newsData.imageUrl = imageUrl;
        }

        // Добавление в базу данных
        const newNewsRef = push(ref(database, 'News'));
        await set(newNewsRef, newsData);

        showSuccess('Новость успешно добавлена');
        resetNewsForm();
        loadNews();
    } catch (error) {
        console.error('Ошибка при добавлении новости:', error);
        showError(error.message || 'Не удалось добавить новость');
    } finally {
        Swal.close(); // Закрываем все модальные окна
    }
}

// Вспомогательные функции
function formatDate(dateString) {
    if (!dateString) return 'Дата не указана';
    try {
        const date = new Date(dateString);
        return isNaN(date) ? dateString : date.toLocaleDateString('ru-RU');
    } catch {
        return dateString;
    }
}

function showLoading(message) {
    Swal.fire({
        title: message,
        allowOutsideClick: false,
        showConfirmButton: false,
        willOpen: () => {
            Swal.showLoading();
        }
    });
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    checkAdminAuth();
    
    // Принудительная загрузка новостей для тестирования
    const testLoadBtn = document.getElementById('testLoadNews');
    if (testLoadBtn) {
        testLoadBtn.addEventListener('click', loadNews);
    }
});
// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================
/**
 * Форматирование даты и времени
 * @param {number|string} timestamp - Временная метка
 * @returns {string} Отформатированная строка даты и времени
 */
function formatDateTime(timestamp) {
    if (!timestamp) return 'Не указано';
    
    const date = new Date(timestamp);
    return date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Показ успешного сообщения
 * @param {string} message - Текст сообщения
 */
function showSuccess(message) {
    Swal.fire({
        position: 'top-end',
        icon: 'success',
        title: message,
        showConfirmButton: false,
        timer: 1500
    });
}

/**
 * Показ сообщения об ошибке
 * @param {string} message - Текст сообщения
 */
function showError(message) {
    Swal.fire({
        icon: 'error',
        title: 'Ошибка',
        text: message
    });
}

/**
 * Настройка обработчиков событий
 */
function setupEventListeners() {
    // Выход из системы
    document.getElementById('logoutButton').addEventListener('click', logout);
    
    // Уведомления
    document.getElementById('saveNotificationBtn').addEventListener('click', saveNotification);
    document.getElementById('clearNotificationBtn').addEventListener('click', () => {
        document.getElementById('notificationMessage').value = '';
        document.getElementById('notificationStart').value = '';
        document.getElementById('notificationEnd').value = '';
    });
    
    // Поиск статей
    document.getElementById('articleSearch').addEventListener('input', filterArticles);
    
    // Новости
    document.getElementById('addNewsButton').addEventListener('click', (e) => {
        e.preventDefault();
        addNews();
    });
    
    document.getElementById('resetNewsForm').addEventListener('click', (e) => {
        e.preventDefault();
        resetNewsForm();
    });
    
    // Табы
    document.querySelectorAll('[data-tab]').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.getAttribute('data-tab');
            switchTab(tabId);
        });
    });
}

/**
 * Переключение между вкладками
 * @param {string} tabId - ID вкладки
 */
function switchTab(tabId) {
    // Скрыть все вкладки
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.add('hidden');
    });
    
    // Показать выбранную вкладку
    document.getElementById(`${tabId}Content`).classList.remove('hidden');
    
    // Обновить активное состояние кнопок табов
    document.querySelectorAll('[data-tab]').forEach(tab => {
        if (tab.getAttribute('data-tab') === tabId) {
            tab.classList.add('active-tab');
        } else {
            tab.classList.remove('active-tab');
        }
    });
    
    // При переключении на вкладку с новостями обновляем список
    if (tabId === 'news') {
        loadNews();
    }
}

/**
 * Выход из системы
 */
function logout() {
    signOut(auth).then(() => {
        window.location.href = 'authorization.html';
    }).catch((error) => {
        console.error('Ошибка при выходе:', error);
        showError('Не удалось выйти из системы');
    });
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    checkAdminAuth();
});