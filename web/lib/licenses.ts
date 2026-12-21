// Licenças que permitem uso comercial. Qualquer outra (NC, ND, "só pesquisa", sem licença) é recusada.
export const ALLOWED_LICENSES = [
  { spdx: 'CC0-1.0', name: 'CC0 (domínio público)', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { spdx: 'PDDL-1.0', name: 'ODC Public Domain', url: 'https://opendatacommons.org/licenses/pddl/1-0/' },
  { spdx: 'public-domain', name: 'Domínio público', url: 'https://creativecommons.org/publicdomain/mark/1.0/' },
  { spdx: 'CC-BY-4.0', name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  { spdx: 'CC-BY-SA-4.0', name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  { spdx: 'CC-BY-SA-3.0', name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  { spdx: 'ODC-By-1.0', name: 'ODC Attribution', url: 'https://opendatacommons.org/licenses/by/1-0/' },
  { spdx: 'MIT', name: 'MIT', url: 'https://opensource.org/license/mit' },
  { spdx: 'Apache-2.0', name: 'Apache 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' },
  { spdx: 'BSD-3-Clause', name: 'BSD 3-Clause', url: 'https://opensource.org/license/bsd-3-clause' },
] as const;

export const BLOCKED_HINT = 'Licenças NC (não comercial), ND (sem derivados), "somente pesquisa" ou sem licença não são aceitas.';
