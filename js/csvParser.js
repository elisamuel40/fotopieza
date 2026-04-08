// csvParser.js - Módulo para cargar, parsear y consultar datos de un archivo CSV de productos

const CSVParser = (() => {
    let productCatalogInMemory = []; // Para búsquedas rápidas después de cargar

    // Posibles encabezados y sus normalizaciones. Permite flexibilidad en el CSV.
    const HEADER_MAPPING = {
        'sku': 'sku',
        'id': 'sku', // Alias
        'codigo': 'sku', // Alias
        'código': 'sku', // Alias
        'upc': 'upc',
        'ean': 'upc', // Alias
        'codigo de barras': 'upc', // Alias
        'descripción': 'description',
        'descripcion': 'description',
        'description': 'description',
        'nombre': 'description', // Alias
        'articulo': 'description', // Alias
        'artículo': 'description' // Alias
    };

    const REQUIRED_FIELDS = ['sku', 'description']; // UPC es opcional

    /**
     * Detecta el delimitador más probable en una línea de texto CSV.
     * @param {string} line - Una línea del archivo CSV.
     * @returns {string} El delimitador detectado (',' o ';') o ',' por defecto.
     */
    function _detectDelimiter(line) {
        const commaCount = (line.match(/,/g) || []).length;
        const semicolonCount = (line.match(/;/g) || []).length;

        if (semicolonCount > commaCount && semicolonCount > 0) {
            return ';';
        }
        // Si hay comas y son más que punto y coma (o igual, o no hay punto y coma)
        // O si no hay ninguno de los dos, por defecto coma (aunque sería raro)
        return ',';
    }

    /**
     * Normaliza y limpia una cadena de texto (quita espacios extra, convierte a mayúsculas si es SKU/UPC).
     * @param {string} text - El texto a normalizar.
     * @param {boolean} isIdentifier - Si es SKU o UPC, se convierte a mayúsculas.
     * @returns {string} El texto normalizado.
     */
    function _normalizeField(text, isIdentifier = false) {
        if (typeof text !== 'string') return '';
        let normalized = text.trim();
        if (isIdentifier) {
            normalized = normalized.toUpperCase();
        }
        // Opcional: reemplazar múltiples espacios internos con uno solo
        // normalized = normalized.replace(/\s+/g, ' ');
        return normalized;
    }

    /**
     * Parsea un archivo CSV.
     * @param {File} file - El objeto File del input.
     * @returns {Promise<Array<object>>} Promesa que resuelve con un array de objetos producto.
     */
    function parseCSVFile(file) {
        return new Promise((resolve, reject) => {
            if (!file || !(file instanceof File)) {
                reject(new Error("Se requiere un objeto File válido."));
                return;
            }

            const reader = new FileReader();

            reader.onload = (event) => {
                const csvText = event.target.result;
                const lines = csvText.split(/\r\n|\n|\r/); // Manejar diferentes finales de línea

                if (lines.length < 2) { // Debe tener al menos encabezado y una línea de datos
                    console.warn("Archivo CSV vacío o solo tiene encabezados.");
                    resolve([]);
                    return;
                }

                const headerLine = lines[0].toLowerCase(); // Convertir a minúsculas para mapeo flexible
                const delimiter = _detectDelimiter(headerLine);
                const rawHeaders = headerLine.split(delimiter).map(h => h.trim().replace(/^"|"$/g, '')); // Quitar comillas si las hay

                // Mapear los encabezados del archivo a nuestros campos conocidos
                const fieldMap = {}; // Ejemplo: { sku: 0, upc: 1, description: 2 }
                let foundHeadersCount = 0;
                rawHeaders.forEach((rawHeader, index) => {
                    const mappedHeader = HEADER_MAPPING[rawHeader];
                    if (mappedHeader) {
                        if (!fieldMap[mappedHeader]) { // Tomar la primera ocurrencia si hay duplicados
                            fieldMap[mappedHeader] = index;
                            foundHeadersCount++;
                        }
                    }
                });

                if (!REQUIRED_FIELDS.every(rf => Object.keys(fieldMap).includes(rf))) {
                    const missing = REQUIRED_FIELDS.filter(rf => !Object.keys(fieldMap).includes(rf));
                    console.error(`Faltan encabezados requeridos en el CSV: ${missing.join(', ')}. Encabezados encontrados mapeados:`, fieldMap);
                    reject(new Error(`Faltan encabezados requeridos: ${missing.join(', ')}.`));
                    return;
                }


                const parsedData = [];
                for (let i = 1; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (!line) continue; // Omitir líneas vacías

                    const values = line.split(delimiter).map(v => v.trim().replace(/^"|"$/g, '')); // Quitar comillas

                    const product = {};
                    let hasAllRequired = true;

                    // Construir el objeto producto usando el fieldMap
                    for (const [fieldName, columnIndex] of Object.entries(fieldMap)) {
                        const value = values[columnIndex] !== undefined ? values[columnIndex] : '';
                        if (fieldName === 'upc') {
                            // Soportar múltiples UPCs separados por '|'
                            product.upcs = value
                                .split('|')
                                .map(u => _normalizeField(u, true))
                                .filter(Boolean);
                        } else {
                            product[fieldName] = _normalizeField(value, fieldName === 'sku');
                            if (REQUIRED_FIELDS.includes(fieldName) && !product[fieldName]) {
                                hasAllRequired = false;
                            }
                        }
                    }

                    // Asegurar que upcs siempre sea un array (incluso si no estaba en el CSV)
                    if (!product.upcs) product.upcs = [];


                    if (hasAllRequired && product.sku) { // SKU es el identificador principal
                        // Prevenir duplicados de SKU en el CSV, tomar el primero.
                        if (!parsedData.some(p => p.sku === product.sku)) {
                            parsedData.push(product);
                        } else {
                            console.warn(`SKU duplicado en CSV: "${product.sku}". Se omite la línea ${i + 1}.`);
                        }
                    } else if (product.sku) { // Tenía SKU pero faltaba otro requerido como descripción
                        console.warn(`Línea ${i + 1} omitida: SKU "${product.sku}" pero falta campo requerido. Datos:`, values);
                    } else if (line) { // Línea no vacía pero no se pudo extraer SKU o campos requeridos
                        console.warn(`Línea ${i + 1} mal formateada o con datos incompletos, omitida. Datos:`, values);
                    }
                }
                resolve(parsedData);
            };

            reader.onerror = (event) => {
                console.error("Error al leer el archivo CSV:", event.target.error);
                reject(new Error("Error al leer el archivo."));
            };

            reader.readAsText(file); // Leer como texto
        });
    }

    /**
     * Guarda el array de productos parseados en la memoria del módulo.
     * @param {Array<object>} parsedArray - El array de productos.
     */
    function loadCSVToMemory(parsedArray) {
        if (!Array.isArray(parsedArray)) {
            console.error("loadCSVToMemory: Se esperaba un array.");
            productCatalogInMemory = [];
            return;
        }
        productCatalogInMemory = parsedArray;
        console.log(`${productCatalogInMemory.length} productos cargados en memoria.`);
    }

    /**
     * Busca un producto por SKU o UPC en el catálogo en memoria.
     * @param {string} inputCode - El código SKU o UPC a buscar.
     * @returns {object|null} El objeto producto si se encuentra, o null.
     */
    function findByCode(inputCode) {
        if (!inputCode || typeof inputCode !== 'string' || productCatalogInMemory.length === 0) {
            return null;
        }
        const normalizedCode = inputCode.trim().toUpperCase();

        // 1. Buscar por UPC (un producto puede tener varios UPCs)
        let foundProduct = productCatalogInMemory.find(p => Array.isArray(p.upcs) && p.upcs.includes(normalizedCode));

        // 2. Si no se encuentra por UPC, buscar por SKU
        if (!foundProduct) {
            foundProduct = productCatalogInMemory.find(p => p.sku === normalizedCode);
        }

        return foundProduct || null;
    }

    /**
     * Devuelve todo el catálogo cargado en memoria.
     * @returns {Array<object>}
     */
    function getFullCatalog() {
        return [...productCatalogInMemory]; // Devuelve una copia para evitar mutaciones externas
    }


    // Exponer la interfaz pública del módulo
    return {
        parseCSVFile,
        loadCSVToMemory,
        findByCode,
        getFullCatalog
        // _detectDelimiter, _normalizeField // Podrían exponerse para testing si es necesario
    };
})();