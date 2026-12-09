import { expect, test } from "@playwright/test";

test.describe("sitio publico", () => {
  test("la portada muestra publicadas y oculta borradores/rechazados", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page
        .getByText("UNJBG inaugura laboratorio de inteligencia artificial")
        .first()
    ).toBeVisible();
    await expect(page.getByText("BORRADOR E2E")).toHaveCount(0);
    await expect(page.getByText("RECHAZADO E2E")).toHaveCount(0);
  });

  test("la ficha de la noticia renderiza titulo y cuerpo", async ({ page }) => {
    await page.goto("/noticias/e2e-post-unjbg");

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "UNJBG inaugura laboratorio"
    );
    await expect(page.locator(".article-body")).toContainText(
      "laboratorio de inteligencia artificial"
    );
  });

  test("la pagina general lista sus noticias", async ({ page }) => {
    await page.goto("/general");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("General");
    await expect(
      page
        .getByText("UNJBG inaugura laboratorio de inteligencia artificial")
        .first()
    ).toBeVisible();
    await expect(page.getByText("BORRADOR E2E")).toHaveCount(0);
  });

  test("la busqueda full-text encuentra coincidencias", async ({ page }) => {
    await page.goto("/buscar?q=laboratorio");

    await expect(
      page
        .getByText("UNJBG inaugura laboratorio de inteligencia artificial")
        .first()
    ).toBeVisible();
    await expect(page.getByText(/\d+ resultado/).first()).toBeVisible();
  });

  test("la busqueda no encuentra textos inexistentes", async ({ page }) => {
    await page.goto("/buscar?q=zzzzzz");

    await expect(page.getByText(/Sin resultados para/)).toBeVisible();
  });

  test("una noticia inexistente devuelve 404", async ({ page }) => {
    const response = await page.goto("/noticias/no-existe");
    expect(response?.status()).toBe(404);
  });

  test("las rutas heredadas redirigen 308 a la taxonomia nueva", async ({ page }) => {
    await page.goto("/seccion/unjbg");
    expect(page.url()).toContain("/general");

    await page.goto(
      "/escuela/escuela-de-ingenieria-en-informatica-y-sistemas"
    );
    expect(page.url()).toContain(
      "/facultad/facultad-de-ingenieria/escuela-de-ingenieria-en-informatica-y-sistemas"
    );
  });

  test("facultades y escuelas responden segun el arbol", async ({ page }) => {
    await page.goto("/facultad/facultad-de-ingenieria");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Facultad de Ingenieria"
    );

    await page.goto(
      "/facultad/facultad-de-ingenieria/escuela-de-ingenieria-en-informatica-y-sistemas"
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Escuela de Ingenieria en Informatica y Sistemas"
    );
  });

  test("una seccion inexistente devuelve 404", async ({ page }) => {
    const response = await page.goto("/seccion/no-existe");
    expect(response?.status()).toBe(404);
  });

  test("el sitemap incluye noticias y temas, pero no el archivo", async ({
    request,
  }) => {
    const response = await request.get("/sitemap.xml");

    expect(response.status()).toBe(200);
    const xml = await response.text();
    expect(xml).toContain("/noticias/e2e-post-unjbg");
    expect(xml).toContain("/tema/investigacion");
    expect(xml).not.toContain("/noticias/e2e-post-draft");
    expect(xml).not.toContain("/noticias/e2e-post-local");
    expect(xml).not.toContain("/varios");
  });

  test("las rutas de temas filtran el feed", async ({ page }) => {
    const response = await page.goto("/tema/investigacion");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Investigación"
    );
    await expect(
      page.getByText(/UNJBG inaugura laboratorio/).first()
    ).toBeVisible();
  });

  test("Varios se sirve como archivo noindex", async ({ page }) => {
    const response = await page.goto("/noticias/e2e-post-local");
    expect(response?.status()).toBe(200);
    const html = await page.content();
    expect(html).toContain("noindex");
  });

  test("la portada usa secciones y temas reales, sin categorias heredadas", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByText("Destacado", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Últimas noticias" }).first()
    ).toBeVisible();
    await expect(page.getByText("Explora la universidad")).toBeVisible();
    await expect(page.getByText("Navegación", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Actualidad universitaria" })
    ).toBeVisible();
    await expect(
      page.getByText("Información pública de fuentes configuradas")
    ).toBeVisible();

    const editorialNav = page.getByRole("navigation", {
      name: "Navegación editorial",
    });
    await expect(editorialNav.getByText("General", { exact: true })).toBeVisible();
    await expect(editorialNav.getByText("Facultades", { exact: true })).toBeVisible();
    await expect(editorialNav.getByText("Escuelas", { exact: true })).toBeVisible();
    await expect(editorialNav.getByText("Temas", { exact: true })).toBeVisible();

    // La navegación por secciones incluye TODAS las facultades y escuelas.
    const explore = page.locator(
      'section[aria-label="Exploración por sección"]'
    );
    await expect(
      explore.getByRole("link", { name: "Facultad de Ingenieria" })
    ).toBeVisible();
    await expect(
      explore.getByRole("link", {
        name: "Escuela de Ingenieria en Informatica y Sistemas",
      })
    ).toBeVisible();

    // Bloques retirados en esta ronda.
    await expect(page.getByText("Categorías")).toHaveCount(0);
    await expect(page.getByText("Agregación")).toHaveCount(0);
    await expect(page.getByText("Eje transversal")).toHaveCount(0);
    const footer = page.locator(".site-footer");
    await expect(footer.getByRole("heading", { name: "Explorar" })).toHaveCount(0);
    await expect(footer.getByRole("heading", { name: "Temas" })).toHaveCount(0);
  });

  test("la barra superior no se desplaza y abre facultades y escuelas reales", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Navegación editorial" });
    const overflow = await nav.evaluate(
      (el) => el.scrollWidth - el.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    await nav.getByText("Facultades", { exact: true }).click();
    const faculty = page.getByRole("link", {
      name: "Facultad de Ingenieria",
    });
    await expect(faculty.first()).toBeVisible();
    await faculty.first().click();
    await expect(page).toHaveURL(/\/facultad\/facultad-de-ingenieria$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Facultad de Ingenieria"
    );

    await page.goto("/");
    await nav.getByText("Escuelas", { exact: true }).click();
    const school = page.getByRole("link", {
      name: "Escuela de Ingenieria en Informatica y Sistemas",
    });
    await expect(school.first()).toBeVisible();
    await school.first().click();
    await expect(page).toHaveURL(
      /\/facultad\/facultad-de-ingenieria\/escuela-de-ingenieria-en-informatica-y-sistemas/
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Escuela de Ingenieria en Informatica y Sistemas"
    );
  });

  test("solo un desplegable abierto a la vez y Escape lo cierra", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Navegación editorial" });
    const faculties = nav.getByRole("button", { name: /Facultades/ });
    const schools = nav.getByRole("button", { name: /Escuelas/ });

    // En `next dev` el HTML SSR llega antes que la hidratacion: se reintenta
    // el clic hasta que el manejador cliente este montado.
    await expect(async () => {
      await faculties.click();
      await expect(faculties).toHaveAttribute("aria-expanded", "true");
    }).toPass();
    await expect(
      page.locator("#nav-panel-facultades")
    ).toBeVisible();

    await schools.click();
    await expect(faculties).toHaveAttribute("aria-expanded", "false");
    await expect(schools).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#nav-panel-facultades")).toBeHidden();
    await expect(page.locator("#nav-panel-escuelas")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(schools).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#nav-panel-escuelas")).toBeHidden();
  });

  test("el menu movil abre todas las secciones y temas sin solaparse", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const menu = page.getByRole("button", { name: "Menú de navegación" });
    await expect(async () => {
      await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
    }).toPass();
    const panel = page.locator("#nav-panel-movil");
    await expect(panel).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "Facultad de Ingenieria" })
    ).toBeVisible();
    await expect(
      panel.getByRole("link", {
        name: "Escuela de Ingenieria en Informatica y Sistemas",
      })
    ).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "Investigación" })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("el destacado no queda debajo de la cabecera sticky", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const header = await page.locator(".site-header").boundingBox();
    const destacado = await page
      .getByText("Destacado", { exact: true })
      .first()
      .boundingBox();
    expect(header).not.toBeNull();
    expect(destacado).not.toBeNull();
    expect(destacado!.y).toBeGreaterThan(header!.y + header!.height);
  });

  test("existe el listado completo y el enlace de salto al contenido", async ({
    page,
  }) => {
    const response = await page.goto("/noticias");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Todas las noticias"
    );

    await page.goto("/");
    const skip = page.getByRole("link", { name: "Saltar al contenido" });
    await skip.focus();
    await expect(skip).toBeVisible();
  });

  test("la portada no desborda en 375, 768 ni 1440 y muestra el menu", async ({
    page,
  }) => {
    await page.goto("/");

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow, `desbordamiento a ${width}px`).toBeLessThanOrEqual(1);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByText("Menú")).toBeVisible();
  });

  test("cabecera y pie tienen fondo propio y navegacion accesible", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const headerBg = await page
      .locator(".site-header")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const navBg = await page
      .locator(".site-nav")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const footerBg = await page
      .locator(".site-footer")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    // Cabecera gris clara, navbar azul con letras blancas y celeste de acento.
    expect(headerBg).toBe("rgb(243, 244, 246)");
    expect(navBg).toBe("rgb(18, 59, 102)");
    expect(footerBg).not.toBe("rgba(0, 0, 0, 0)");
    const navLine = await page
      .locator(".site-nav")
      .evaluate((el) => getComputedStyle(el).borderTopColor);
    const footerLine = await page
      .locator(".site-footer")
      .evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(navLine).toBe("rgb(75, 138, 220)");
    expect(navLine).toBe(footerLine);
    const navColor = await page
      .locator(".site-nav")
      .evaluate((el) => getComputedStyle(el).color);
    expect(navColor).toBe("rgb(255, 255, 255)");

    const navLink = page
      .getByRole("navigation", { name: "Navegación editorial" })
      .getByRole("link", { name: "Inicio" });
    await expect(async () => {
      await navLink.focus();
      const outline = await navLink.evaluate(
        (el) => getComputedStyle(el).outlineColor
      );
      // La barra es azul oscuro: el indicador de foco blanco contrasta.
      expect(outline).toBe("rgb(255, 255, 255)");
    }).toPass();

    await expect(
      page.getByRole("search", { name: "Buscar noticias" })
    ).toBeVisible();
    const height = await navLink.evaluate(
      (el) => el.getBoundingClientRect().height
    );
    expect(height).toBeGreaterThanOrEqual(40);
  });

  test("el riel mantiene las facultades plegadas y abre la seccion activa", async ({
    page,
  }) => {
    await page.goto("/noticias/e2e-post-unjbg");
    const rail = page
      .getByRole("heading", { name: "Secciones" })
      .locator("xpath=..");
    const details = rail.locator("details").first();
    await expect(details).not.toHaveAttribute("open", "");

    await details
      .locator("summary")
      .evaluate((el) => (el as HTMLElement).click());
    await expect(details).toHaveAttribute("open", "");

    await page.goto("/noticias/e2e-post-facultad");
    const activeRail = page
      .getByRole("heading", { name: "Secciones" })
      .locator("xpath=..");
    await expect(
      activeRail.locator("details").filter({ hasText: "Facultad de Ingenieria" })
    ).toHaveAttribute("open", "");
  });

  test("la galeria no repite la portada ni dos copias de la misma foto", async ({
    page,
  }) => {
    await page.goto("/noticias/e2e-post-galeria");
    const gallery = page.locator(
      'div[aria-label="Imágenes de Galeria de prueba sin fotos duplicadas"]'
    );
    await expect(gallery.getByRole("button", { name: /Ampliar imagen/ })).toHaveCount(2);

    await gallery.getByRole("button", { name: /Ampliar imagen 1 de 2/ }).click();
    const dialog = page.getByRole("dialog", { name: /Galería de imágenes/ });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("los enlaces del pie van separados en columna", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Enlaces del pie" });
    const styles = await nav.evaluate((el) => {
      const css = getComputedStyle(el);
      return { direction: css.flexDirection, gap: css.rowGap };
    });
    expect(styles.direction).toBe("column");
    expect(parseFloat(styles.gap)).toBeGreaterThanOrEqual(4);
  });

  test("el panel de accesibilidad cambia tema, tamano, contraste y movimiento", async ({
    page,
  }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Opciones de accesibilidad" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();

    const panel = page.locator("#panel-accesibilidad");
    await expect(panel).toBeVisible();

    await panel.getByRole("button", { name: /Oscuro/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkBg = await page
      .locator("body")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(darkBg).toBe("rgb(7, 10, 15)");
    // El navbar se oscurece en modo oscuro y mantiene letras blancas.
    const navStyles = await page.locator(".site-nav").evaluate((el) => {
      const css = getComputedStyle(el);
      return { background: css.backgroundColor, color: css.color };
    });
    expect(navStyles.background).toBe("rgb(10, 37, 64)");
    expect(navStyles.color).toBe("rgb(255, 255, 255)");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await button.click();
    await panel.getByRole("button", { name: /Claro/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await panel.getByRole("button", { name: /A\+/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-scale", "large");
    const fontSize = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).fontSize);
    expect(parseFloat(fontSize)).toBeCloseTo(18, 1);

    await panel.getByRole("button", { name: "Alto contraste" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");

    await panel.getByRole("button", { name: "Reducir animaciones" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
    const transition = await page
      .locator(".site-footer a")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(transition)).toBeLessThan(0.01);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-text-scale", "large");
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  });

  test("la paginacion permite elegir pagina e ir a la ultima", async ({ page }) => {
    await page.goto("/noticias");
    const pager = page.getByRole("navigation", { name: "Paginación" });
    await expect(pager.getByRole("link", { name: /Última/ })).toBeVisible();
    await expect(pager.getByText("Primera")).toBeVisible();

    await pager.getByRole("link", { name: /Última/ }).click();
    await expect(page).toHaveURL(/\/noticias\?page=2$/);
    await expect(pager.getByText("Primera")).toBeVisible();
    await expect(pager.getByRole("link", { name: /Última/ })).toBeHidden();
    await expect(pager.locator('[aria-current="page"]')).toHaveText("2");

    await pager.getByRole("link", { name: "Primera" }).click();
    await expect(page).toHaveURL(/\/noticias$/);
    await pager.getByLabel("Ir a página").fill("2");
    await pager.getByRole("button", { name: "Ir" }).click();
    await expect(page).toHaveURL(/\?page=2$/);
  });

  test("los textos principales cumplen contraste AA en claro y oscuro", async ({
    page,
  }) => {
    await page.goto("/noticias");

    const measure = async () =>
      page.evaluate(() => {
        const parse = (value: string) => {
          if (value.startsWith("oklab(")) {
            const [lightness, a, b] =
              value.match(/[\d.-]+/g)?.map(Number).slice(0, 3) ?? [];
            const l = lightness + 0.3963377774 * a + 0.2158037573 * b;
            const m = lightness - 0.1055613458 * a - 0.0638541728 * b;
            const s = lightness - 0.0894841775 * a - 1.291485548 * b;
            const l3 = l * l * l;
            const m3 = m * m * m;
            const s3 = s * s * s;
            const rgb = [
              4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
              -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
              -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
            ].map((channel) => Math.round(255 * Math.min(1, Math.max(0, channel))));
            const alpha = Number(value.match(/\/\s*([\d.]+)/)?.[1] ?? 1);
            return { rgb, alpha };
          }
          if (value.startsWith("oklch(")) {
            const [lightness, chroma, hue] =
              value.match(/[\d.-]+/g)?.map(Number).slice(0, 3) ?? [];
            const rad = (hue * Math.PI) / 180;
            return parse(`oklab(${lightness} ${chroma * Math.cos(rad)} ${chroma * Math.sin(rad)})`);
          }
          const nums = value.match(/[\d.]+/g)?.map(Number) ?? [];
          return { rgb: nums.slice(0, 3), alpha: nums[3] ?? 1 };
        };
        const luminance = (rgb: number[]) => {
          const lin = rgb.map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
        };
        const blend = (fg: number[], bg: number[], alpha: number) =>
          fg.map((channel, index) => channel * alpha + bg[index] * (1 - alpha));
        const backgroundOf = (element: Element) => {
          const chain: { rgb: number[]; alpha: number }[] = [];
          let node: Element | null = element;
          while (node) {
            const parsed = parse(getComputedStyle(node).backgroundColor);
            if (parsed.rgb.length === 3 && parsed.alpha > 0) {
              chain.push(parsed);
              if (parsed.alpha >= 1) break;
            }
            node = node.parentElement;
          }
          let result = [255, 255, 255];
          for (const layer of chain.reverse()) {
            result = blend(layer.rgb, result, layer.alpha);
          }
          return result;
        };
        const selectors = [
          ".site-nav a",
          ".site-nav button",
          ".site-footer a",
          'nav[aria-label="Paginación"] a',
          'nav[aria-label="Paginación"] [aria-current="page"]',
        ];
        return selectors.map((selector) => {
          const element = document.querySelector(selector);
          if (!element) return { selector, ratio: 0 };
          const text = parse(getComputedStyle(element).color);
          const base = backgroundOf(element);
          const fg = luminance(blend(text.rgb, base, text.alpha));
          const bg = luminance(base);
          const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
          return { selector, ratio: Math.round(ratio * 100) / 100 };
        });
      });

    for (const { selector, ratio } of await measure()) {
      expect(ratio, `contraste de ${selector}`).toBeGreaterThanOrEqual(4.5);
    }

    const button = page.getByRole("button", { name: "Opciones de accesibilidad" });
    await button.click();
    await page.locator("#panel-accesibilidad").getByRole("button", { name: /Oscuro/ }).click();
    await page.keyboard.press("Escape");

    for (const { selector, ratio } of await measure()) {
      expect(ratio, `contraste oscuro de ${selector}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("respeta la preferencia de color del sistema antes del primer paint", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});
