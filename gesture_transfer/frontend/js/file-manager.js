/**
 * File selection and image management.
 * Handles file picker, image preview, and transfer preparation.
 */

class FileManager {
    constructor() {
        this.selectedImage = null;
        this.selectedImageData = null;
        this.selectedFilename = null;
        this.fileInput = null;

        // Callbacks
        this.onImageSelected = null;
        this.onImageCleared = null;
        this.onError = null;

        // Settings
        this.maxFileSize = 10 * 1024 * 1024; // 10MB
        this.allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    }

    /**
     * Create and return a file input element.
     */
    createFilePicker() {
        if (this.fileInput) {
            return this.fileInput;
        }

        this.fileInput = document.createElement("input");
        this.fileInput.type = "file";
        this.fileInput.accept = "image/*";
        this.fileInput.style.display = "none";

        this.fileInput.addEventListener("change", (e) => this.handleFileSelect(e));

        document.body.appendChild(this.fileInput);
        return this.fileInput;
    }

    /**
     * Open the file picker dialog.
     */
    openPicker() {
        if (!this.fileInput) {
            this.createFilePicker();
        }
        this.fileInput.click();
    }

    /**
     * Handle file selection from the picker.
     */
    handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;

        // Reset input for re-selection of same file
        event.target.value = "";

        // Validate file type
        if (!this.allowedTypes.includes(file.type)) {
            const error = `Invalid file type: ${file.type}. Allowed: ${this.allowedTypes.join(", ")}`;
            console.error(error);
            if (this.onError) {
                this.onError(new Error(error));
            }
            return;
        }

        // Validate file size
        if (file.size > this.maxFileSize) {
            const sizeMB = (this.maxFileSize / (1024 * 1024)).toFixed(1);
            const error = `File too large. Maximum size: ${sizeMB}MB`;
            console.error(error);
            if (this.onError) {
                this.onError(new Error(error));
            }
            return;
        }

        this.loadFile(file);
    }

    /**
     * Load a file and prepare for display/transfer.
     */
    loadFile(file) {
        this.selectedFilename = file.name;

        const reader = new FileReader();

        reader.onload = (e) => {
            this.selectedImageData = e.target.result;

            // Create image element for preview
            this.selectedImage = new Image();

            this.selectedImage.onload = () => {
                console.log(`Image loaded: ${this.selectedFilename} (${this.selectedImage.width}x${this.selectedImage.height})`);

                if (this.onImageSelected) {
                    this.onImageSelected(this.selectedImage, this.selectedFilename, this.selectedImageData);
                }
            };

            this.selectedImage.onerror = () => {
                const error = "Failed to load image";
                console.error(error);
                if (this.onError) {
                    this.onError(new Error(error));
                }
            };

            this.selectedImage.src = this.selectedImageData;
        };

        reader.onerror = () => {
            const error = "Failed to read file";
            console.error(error);
            if (this.onError) {
                this.onError(new Error(error));
            }
        };

        reader.readAsDataURL(file);
    }

    /**
     * Get the payload for image transfer.
     */
    getTransferPayload() {
        if (!this.selectedImageData) {
            return null;
        }

        return {
            type: "image_transfer",
            image_data: this.selectedImageData,
            filename: this.selectedFilename || "image.jpg",
            timestamp: Date.now()
        };
    }

    /**
     * Clear the current selection.
     */
    clearSelection() {
        this.selectedImage = null;
        this.selectedImageData = null;
        this.selectedFilename = null;

        if (this.onImageCleared) {
            this.onImageCleared();
        }
    }

    /**
     * Check if an image is selected.
     */
    hasSelection() {
        return this.selectedImage !== null && this.selectedImageData !== null;
    }

    /**
     * Get selected image info.
     */
    getSelectionInfo() {
        if (!this.hasSelection()) {
            return null;
        }

        return {
            filename: this.selectedFilename,
            width: this.selectedImage.width,
            height: this.selectedImage.height,
            size: Math.round(this.selectedImageData.length * 0.75 / 1024), // Approximate KB
            image: this.selectedImage
        };
    }

    /**
     * Load image from URL (for testing or preloading).
     */
    async loadFromUrl(url, filename = "image.jpg") {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";

            img.onload = () => {
                // Convert to data URL
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);

                this.selectedImageData = canvas.toDataURL("image/jpeg", 0.9);
                this.selectedImage = img;
                this.selectedFilename = filename;

                if (this.onImageSelected) {
                    this.onImageSelected(this.selectedImage, this.selectedFilename, this.selectedImageData);
                }

                resolve(img);
            };

            img.onerror = () => {
                reject(new Error("Failed to load image from URL"));
            };

            img.src = url;
        });
    }

    /**
     * Download an image (for receiver).
     */
    downloadImage(imageData, filename) {
        const link = document.createElement("a");
        link.href = imageData;
        link.download = filename || "received-image.jpg";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// Export for use in other modules
window.FileManager = FileManager;
