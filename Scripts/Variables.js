var input = document.getElementById("input"),
	log = document.getElementById("log"),
	promptElement = document.getElementById("prompt"),
	workingDirectory = "",
	vars = [],
	memory = [],
	memoryPos = 0,
	navigatingInMemory = false,
	promptState = "default",
	echoState = "on",
	toFile = false,
	toExec = [],
	prompt = pathToString() + ">";

function pathToString() {
	return workingDirectory || "$";
}
