// Global interactions and helpers

window.addEventListener('DOMContentLoaded', () => {
  // fade in the entire page
  const body = document.getElementById('page-body');
  if (body) {
    requestAnimationFrame(() => {
      body.style.opacity = '1';
    });
  }

  // Add CSS animation for messages
  const style = document.createElement('style');
  style.textContent = `
    .message-fadeout {
      opacity: 0 !important;
      transform: translateY(-20px) !important;
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);

  // auto-dismiss messages after 5 seconds
  setTimeout(() => {
    const messages = document.querySelectorAll('[data-auto-dismiss="true"]');
    messages.forEach((message) => {
      setTimeout(() => {
        message.classList.add('message-fadeout');
        setTimeout(() => {
          try {
            message.remove();
          } catch (e) {
            message.style.display = 'none';
          }
        }, 300);
      }, 5000);
    });
  }, 100);

  // mobile menu toggle
  const mobileBtn = document.getElementById('mobile-menu-button');
  const mobileMenu = document.getElementById('mobile-menu');
  if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });
  }

  // profile dropdown
  const profileBtn = document.getElementById('profile-button');
  const profileDropdown = document.getElementById('profile-dropdown');
  if (profileBtn && profileDropdown) {
    profileBtn.addEventListener('click', (e) => {
      e.preventDefault();
      profileDropdown.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (
        !profileDropdown.contains(e.target) &&
        !profileBtn.contains(e.target)
      ) {
        profileDropdown.classList.add('hidden');
      }
    });
  }

  // form loading spinner
  document.querySelectorAll('form').forEach((form) => {
    form.addEventListener('submit', () => {
      const btn = form.querySelector('button[type=submit]');
      if (btn) {
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
        const loader = `<svg class="animate-spin h-5 w-5 mr-2 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>`;
        btn.innerHTML = loader + (btn.textContent.trim() || 'Loading');
      }
    });
  });

  // drag & drop upload area (supports both new drop-area id and legacy dropzone)
  const dropArea = document.getElementById('drop-area') || document.getElementById('dropzone');
  if (dropArea) {
    const preventDefaults = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((evt) => {
      dropArea.addEventListener(evt, preventDefaults, false);
    });

    dropArea.addEventListener('dragover', () => {
      dropArea.classList.add('ring-2', 'ring-primary');
    });
    dropArea.addEventListener('dragleave', () => {
      dropArea.classList.remove('ring-2', 'ring-primary');
    });
    dropArea.addEventListener('drop', (e) => {
      dropArea.classList.remove('ring-2', 'ring-primary');
      const files = e.dataTransfer.files;
      const input = document.querySelector('input[type=file]');
      if (input) input.files = files;
    });
  }
});
